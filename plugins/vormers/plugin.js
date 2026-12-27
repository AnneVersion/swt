'use strict';
/* Vormers, naar ShaperBox van Cableguys: tekenbare curven in de maat die het geluid vormen.

   Elke vormer heeft een eigen curve (teken met de muis), een lengte in tellen en een diepte.
   De curve wordt per cyclus sample-nauwkeurig op de Web Audio-parameters gezet
   (setValueCurveAtTime), in de maat van de studio. De vormers staan in een vaste keten
   tussen de uitgang en de compressor, dus ze werken op alles wat je hoort: pads, de
   sequencer, de instrumenten, de tijdlijn. Wat je opneemt met "opnemen wat je hoort"
   krijgt ze mee.

   Vormers: Volume (VolumeShaper, Kickstart), Filter (FilterShaper), Pan (PanShaper,
   PanCake), Breedte (WidthShaper), Kraak (CrushShaper), Drive (DriveShaper), Ruis
   (NoiseShaper), Vloeibaar (LiquidShaper), Galm (ReverbShaper), Tijd (TimeShaper,
   HalfTime, TimeStop). Geen banden en geen envelope-volgers: dat is de versie 1.
   Het stotteren, vertragen en kraken zit in vormer-processor.js (AudioWorklet). */
(function () {
    const VORMERS = [
        { id: 'volume', naam: 'Volume', naar: 'VolumeShaper, Kickstart', uitleg: 'Het volume volgt de curve: pompen zoals een sidechain, gaten in een galm, tremolo.', knoppen: [] },
        { id: 'filter', naam: 'Filter', naar: 'FilterShaper', uitleg: 'Een laagdoorlaatfilter dat open en dicht gaat met de curve. Hoog in de curve is open.', knoppen: [['reso', 'Resonantie', 0, 18, 0.5, 3, '']] },
        { id: 'pan', naam: 'Pan', naar: 'PanShaper, PanCake', uitleg: 'Links en rechts: onderaan de curve is links, bovenaan rechts, het midden is het midden.', knoppen: [] },
        { id: 'breedte', naam: 'Breedte', naar: 'WidthShaper', uitleg: 'De stereobreedte: onderaan mono, in het midden gewoon, bovenaan extra breed (mid/side).', knoppen: [] },
        { id: 'kraak', naam: 'Kraak', naar: 'CrushShaper', uitleg: 'Minder bits en minder samples per seconde, zoveel als de curve hoog staat: van schoon naar lo-fi.', knoppen: [['bits', 'Bits', 2, 14, 1, 6, ''], ['houd', 'Verlaging', 1, 40, 1, 8, 'x']] },
        { id: 'drive', naam: 'Drive', naar: 'DriveShaper', uitleg: 'Vervorming die aanzwelt met de curve: van warm naar grommend.', knoppen: [['hard', 'Hardheid', 0, 1, 0.01, 0.5, '']] },
        { id: 'ruis', naam: 'Ruis', naar: 'NoiseShaper', uitleg: 'Een laag ruis die meeloopt met de curve, voor textuur en lo-fi.', knoppen: [['toon', 'Toon', 200, 12000, 100, 3000, ' Hz'], ['sterkte', 'Sterkte', 0, 1, 0.01, 0.3, '']] },
        { id: 'vloeibaar', naam: 'Vloeibaar', naar: 'LiquidShaper', uitleg: 'Een flanger waarvan de vertraging de curve volgt: zwevend, als een straalmotor als je de terugkoppeling opendraait.', knoppen: [['terug', 'Terugkoppeling', 0, 0.9, 0.01, 0.5, ''], ['mix', 'Mix', 0, 1, 0.01, 0.5, '']] },
        { id: 'galm', naam: 'Galm', naar: 'ReverbShaper', uitleg: 'Galm die ritmisch opengaat en dichtvalt met de curve.', knoppen: [['lengte', 'Lengte', 0.3, 6, 0.1, 2.2, ' s']] },
        { id: 'tijd', naam: 'Tijd', naar: 'TimeShaper, HalfTime, TimeStop', uitleg: 'Stotteren (een stukje blijft herhalen zolang de curve hoog staat), vertragen (halve tijd) of een bandstop.', knoppen: [['stuk', 'Stukje', 1, 8, 1, 4, '/32']], keuzes: [['modus', 'Modus', [['stotter', 'stotteren'], ['vertragen', 'vertragen (halve tijd)'], ['stop', 'bandstop']], 'stotter']] }
    ];
    const PRESETS = [
        ['vlak', 'Vlak', [[0, 1], [1, 1]]],
        ['pomp', 'Pomp (sidechain)', [[0, 0], [0.06, 0], [0.55, 1], [1, 1]]],
        ['gaten', 'Gaten', [[0, 1], [0.49, 1], [0.5, 0], [1, 0]]],
        ['tremolo', 'Tremolo', [[0, 1], [0.25, 0], [0.5, 1], [0.75, 0], [1, 1]]],
        ['zaagop', 'Zaag op', [[0, 0], [1, 1]]],
        ['zaagaf', 'Zaag af', [[0, 1], [1, 0]]],
        ['driehoek', 'Driehoek', [[0, 0], [0.5, 1], [1, 0]]],
        ['vierkant', 'Vierkant (1/4)', [[0, 1], [0.24, 1], [0.25, 0], [0.49, 0], [0.5, 1], [0.74, 1], [0.75, 0], [1, 0]]],
        ['willekeur', 'Willekeur', null]
    ];
    const LENGTES = [['0.25', '1/16'], ['0.5', '1/8'], ['1', '1 tel'], ['2', '2 tellen'], ['4', '1 maat'], ['8', '2 maten']];
    const N = 256;   // punten per cyclus op de parameter

    function sampleCurve(punten, n) {
        const uit = new Float32Array(n); const p = punten.slice().sort((a, b) => a[0] - b[0]);
        let j = 0;
        for (let i = 0; i < n; i++) {
            const x = i / (n - 1);
            while (j < p.length - 2 && p[j + 1][0] <= x) j++;
            const a = p[j], b = p[Math.min(p.length - 1, j + 1)];
            const t = b[0] > a[0] ? Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) : 0;
            uit[i] = a[1] + (b[1] - a[1]) * t;
        }
        return uit;
    }
    const slaDiep = (y, d) => 1 - d + y * d;   // diepte 0: altijd 1 (geen werking), diepte 1: de curve zelf


    // ---------------------------------------------------------------- API voor de kanaalstroken van de DAW (inserts, zoals in Logic)
    const LEEG = () => ({ gekozen: 'volume', v: {}, doel: 'alles', sporen: [] });
    SWT.vormers = {
        stand() { const o = SWT.open.vormers; if (o && o.st) return o.st; try { return Object.assign(LEEG(), JSON.parse(localStorage.getItem('swt-vormers') || '{}')); } catch (e) { return LEEG(); } },
        actief() { return Object.values(this.stand().v || {}).some(d => d && d.aan); },
        aantalAan() { return Object.values(this.stand().v || {}).filter(d => d && d.aan).length; },
        live() { return !!(SWT.open.vormers || SWT._vormersAchter); },
        opSpoor(id) { const st = this.stand(); return st.doel === 'sporen' && (st.sporen || []).includes(id); },
        opAlles() { return this.stand().doel !== 'sporen'; },
        // het venster openen zonder het te tonen (na herladen: de inserts blijven werken)
        _open(toon) { const was = !!SWT.open.vormers; const o = SWT.openPlugin('vormers'); if (!o) return null; if (!toon && !was) { const m = document.getElementById('vormersModal'); if (m) m.style.display = 'none'; } return o; },
        open() { return this._open(true); },
        zetSpoor(id, aan, toon) {
            const o = this._open(toon !== false); if (!o) return;
            o.st.sporen = aan ? [...new Set([...(o.st.sporen || []), id])] : (o.st.sporen || []).filter(x => x !== id);
            o.st.doel = o.st.sporen.length ? 'sporen' : 'alles';
            if (aan && !this.actief()) o.zetAan(o.st.gekozen || 'volume', true);   // een insert zonder vormer aan is niets: zet de gekozen vormer aan
            o.zetDoel(); o.tekenDoel(); o.bewaar();
        },
        zetAlles(aan, toon) {
            const o = this._open(toon !== false); if (!o) return;
            if (aan) { o.st.doel = 'alles'; o.st.sporen = []; if (!this.actief()) o.zetAan(o.st.gekozen || 'volume', true); }
            else { VORMERS.forEach(x => { if (o.st.v[x.id].aan) o.zetAan(x.id, false); }); }
            o.zetDoel(); o.tekenDoel(); o.bewaar();
        },
        // na herladen: als er iets aan stond, stil openen zodat de inserts weer klinken
        herstel() { if (this.actief() && !SWT.open.vormers) { try { this._open(false); } catch (e) { console.warn('vormers herstel', e); } } }
    };
    SWT.registreer({
        id: 'vormers', naam: 'Vormers', knop: 'Vormers', groep: 'Effecten',
        uitleg: 'Tekenbare curven in de maat die alles vormen wat je hoort: volume, filter, pan, breedte, kraak, drive, ruis, vloeibaar, galm en tijd (naar ShaperBox)',
        open(host) {
            const c = host.ctx();
            const st = { gekozen: 'volume', v: {}, doel: 'alles', sporen: [] };
            try { Object.assign(st, JSON.parse(localStorage.getItem('swt-vormers') || '{}')); } catch (e) {}
            VORMERS.forEach(V => { const d = st.v[V.id] = Object.assign({ aan: false, lengte: 4, diepte: 1, punten: [[0, 1], [1, 1]] }, st.v[V.id] || {}); V.knoppen.forEach(k => { if (d[k[0]] === undefined) d[k[0]] = k[5]; }); (V.keuzes || []).forEach(k => { if (d[k[0]] === undefined) d[k[0]] = k[3]; }); });
            const bewaar = () => { try { localStorage.setItem('swt-vormers', JSON.stringify(st)); } catch (e) {} };

            // ---- de keten: in -> tijd/kraak (worklet) -> drive -> filter -> vloeibaar -> ruis -> galm -> pan -> breedte -> volume -> uit
            const inn = c.createGain(), uit = c.createGain();
            let werk = null; const nodes = {};
            const drivePre = c.createGain(), driveWs = c.createWaveShaper(), drivePost = c.createGain();
            (() => { const n = 2048, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; k[i] = Math.tanh(x * 1.5) / Math.tanh(1.5); } driveWs.curve = k; driveWs.oversample = '2x'; })();
            const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000; filter.Q.value = 0;
            const vlIn = c.createGain(), vlDroog = c.createGain(), vlDelay = c.createDelay(0.05), vlTerug = c.createGain(), vlNat = c.createGain(), vlUit = c.createGain();
            vlIn.connect(vlDroog); vlDroog.connect(vlUit); vlIn.connect(vlDelay); vlDelay.connect(vlNat); vlNat.connect(vlUit); vlDelay.connect(vlTerug); vlTerug.connect(vlDelay); vlNat.gain.value = 0; vlTerug.gain.value = 0; vlDelay.delayTime.value = 0.003;
            const ruisBuf = (() => { const b = c.createBuffer(2, c.sampleRate * 2, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return b; })();
            const ruisSrc = c.createBufferSource(); ruisSrc.buffer = ruisBuf; ruisSrc.loop = true; const ruisF = c.createBiquadFilter(); ruisF.type = 'lowpass'; ruisF.frequency.value = 3000; const ruisG = c.createGain(); ruisG.gain.value = 0; ruisSrc.connect(ruisF); ruisF.connect(ruisG); ruisSrc.start();
            const ruisSom = c.createGain();
            let galm = null; const galmIn = c.createGain(), galmNat = c.createGain(), galmSom = c.createGain(); galmNat.gain.value = 0;
            const panner = c.createStereoPanner();
            // breedte: mid/side
            const brIn = c.createGain(), split = c.createChannelSplitter(2), merge = c.createChannelMerger(2);
            const mL = c.createGain(), mR = c.createGain(), sL = c.createGain(), sR = c.createGain(), mid = c.createGain(), side = c.createGain(), sideW = c.createGain(), min1 = c.createGain();
            mL.gain.value = 0.5; mR.gain.value = 0.5; sL.gain.value = 0.5; sR.gain.value = -0.5; min1.gain.value = -1; sideW.gain.value = 1;
            brIn.connect(split); split.connect(mL, 0); split.connect(mR, 1); split.connect(sL, 0); split.connect(sR, 1); mL.connect(mid); mR.connect(mid); sL.connect(side); sR.connect(side); side.connect(sideW);
            mid.connect(merge, 0, 0); sideW.connect(merge, 0, 0); mid.connect(merge, 0, 1); sideW.connect(min1); min1.connect(merge, 0, 1);
            const volume = c.createGain();
            // verbinden (de worklet komt er later tussen als hij geladen is)
            const ketenNa = () => { drivePre.connect(driveWs); driveWs.connect(drivePost); drivePost.connect(filter); filter.connect(vlIn); vlUit.connect(ruisSom); ruisG.connect(ruisSom); ruisSom.connect(galmIn); galmIn.connect(galmSom); galmIn.connect(galmNat); galmSom.connect(panner); panner.connect(brIn); merge.connect(volume); volume.connect(uit); };
            ketenNa();
            inn.connect(drivePre);
            (async () => {
                try {
                    await c.audioWorklet.addModule('plugins/vormers/vormer-processor.js');
                    werk = new AudioWorkletNode(c, 'vormer-processor', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
                    inn.disconnect(); inn.connect(werk); werk.connect(drivePre); status.textContent = 'Klaar. Klik een vormer: hij gaat aan. Teken de curve en kies boven waarop hij werkt.';
                } catch (e) { status.textContent = 'Tijd en Kraak werken niet (AudioWorklet laadt niet: ' + e.message + '). De rest wel.'; }
            })();
            // waar de vormers op werken: alles wat je hoort (tussen uitgang en compressor), of een of meer sporen (hun bus loopt dan door deze keten)
            let gerouteerd = [];
            const opAlles = () => { const D = SWT.daw; gerouteerd.forEach(id => D && D.ontroutes(id)); gerouteerd = []; try { uit.disconnect(); } catch (e) {} ketenNaUit(); host.tussenvoegen(inn, uit); };
            const opSporen = (ids) => { const D = SWT.daw; if (!D) return opAlles(); host.weghalen(inn, uit); gerouteerd.forEach(id => D.ontroutes(id)); gerouteerd = []; try { uit.disconnect(); } catch (e) {} ketenNaUit(); uit.connect(D.masterIn()); ids.forEach(id => { if (D.routeer(id, inn)) gerouteerd.push(id); }); };
            const ketenNaUit = () => { try { volume.disconnect(); } catch (e) {} volume.connect(uit); };
            const zetDoel = () => { const D = SWT.daw; const bestaand = D ? st.sporen.filter(id => D.project.sporen.some(x => x.id === id)) : []; if (st.doel === 'sporen' && bestaand.length) opSporen(bestaand); else { st.doel = 'alles'; opAlles(); } if (D) D.meld('mixer'); };
            zetDoel();

            // ---- de parameters per vormer: welke AudioParam, en hoe de curve (0..1) daarop afbeeldt
            const doel = {
                volume: (y, d) => [[volume.gain, y.map(v => slaDiep(v, d.diepte))]],
                filter: (y, d) => [[filter.frequency, y.map(v => 80 * Math.pow(20000 / 80, slaDiep(v, d.diepte)))]],
                pan: (y, d) => [[panner.pan, y.map(v => (v * 2 - 1) * d.diepte)]],
                breedte: (y, d) => [[sideW.gain, y.map(v => 1 + (v * 2 - 1) * d.diepte)]],
                kraak: (y, d) => werk ? [[werk.parameters.get('bits'), y.map(v => 16 - (16 - d.bits) * v * d.diepte)], [werk.parameters.get('houd'), y.map(v => 1 + (d.houd - 1) * v * d.diepte)]] : [],
                drive: (y, d) => [[drivePre.gain, y.map(v => 1 + v * d.diepte * (4 + d.hard * 40))], [drivePost.gain, y.map(v => 1 / Math.sqrt(1 + v * d.diepte * (4 + d.hard * 40)) * 1.2)]],
                ruis: (y, d) => [[ruisG.gain, y.map(v => v * d.diepte * d.sterkte * 0.5)]],
                vloeibaar: (y, d) => [[vlDelay.delayTime, y.map(v => 0.0006 + v * d.diepte * 0.009)]],
                galm: (y, d) => [[galmNat.gain, y.map(v => v * d.diepte)]],
                tijd: (y, d) => {
                    if (!werk) return [];
                    if (d.modus === 'stotter') return [[werk.parameters.get('stotter'), y.map(v => v * d.diepte > 0.5 ? 1 : 0)], [werk.parameters.get('snelheid'), y.map(() => 1)]];
                    if (d.modus === 'vertragen') return [[werk.parameters.get('stotter'), y.map(() => 0)], [werk.parameters.get('snelheid'), y.map(v => 1 - v * d.diepte * 0.5)]];
                    return [[werk.parameters.get('stotter'), y.map(() => 0)], [werk.parameters.get('snelheid'), y.map(v => Math.max(0, 1 - v * d.diepte))]];
                }
            };
            const rust = {   // wat de parameter is als de vormer uit staat
                volume: () => [[volume.gain, 1]], filter: () => [[filter.frequency, 20000], [filter.Q, 0]], pan: () => [[panner.pan, 0]], breedte: () => [[sideW.gain, 1]],
                kraak: () => werk ? [[werk.parameters.get('bits'), 16], [werk.parameters.get('houd'), 1]] : [], drive: () => [[drivePre.gain, 1], [drivePost.gain, 1]], ruis: () => [[ruisG.gain, 0]],
                vloeibaar: () => [[vlDelay.delayTime, 0.003], [vlNat.gain, 0], [vlTerug.gain, 0]], galm: () => [[galmNat.gain, 0]], tijd: () => werk ? [[werk.parameters.get('stotter'), 0], [werk.parameters.get('snelheid'), 1]] : []
            };
            const vast = {   // knoppen die niet met de curve mee bewegen
                filter: d => { filter.Q.value = d.reso; }, vloeibaar: d => { vlNat.gain.value = d.mix; vlDroog.gain.value = 1 - d.mix * 0.5; vlTerug.gain.value = d.terug; },
                ruis: d => { ruisF.frequency.value = d.toon; }, tijd: d => { if (werk) werk.parameters.get('stuk').value = d.stuk * host.slagDuur() / 8; },
                galm: d => { const nieuw = host.galm(d.lengte); if (galm) { try { galmNat.disconnect(); galm.disconnect(); } catch (e) {} } galm = nieuw; galmNat.connect(galm); galm.connect(galmSom); }
            };

            // ---- de planner: elke cyclus opnieuw op de maat zetten, een stukje vooruit
            const plan = { tot: {}, nul: {} };
            const herstart = (id) => { const nu = c.currentTime; (doel[id](sampleCurve(st.v[id].punten, 2), st.v[id]) || []).forEach(([p]) => { try { p.cancelScheduledValues(nu); } catch (e) {} }); plan.tot[id] = 0; };
            const zetRust = (id) => { const nu = c.currentTime; (rust[id]() || []).forEach(([p, w]) => { try { p.cancelScheduledValues(nu); p.setValueAtTime(w, nu); } catch (e) {} }); plan.tot[id] = 0; };
            const tik = () => {
                const nu = c.currentTime;
                VORMERS.forEach(V => {
                    const d = st.v[V.id]; if (!d.aan) return;
                    const D = d.lengte * host.slagDuur(); const nul = (typeof klokNul !== 'undefined' && klokNul) ? klokNul : (plan.nul[V.id] || (plan.nul[V.id] = nu));
                    let start = plan.tot[V.id] || 0;
                    const y = sampleCurve(d.punten, N);
                    if (start < nu) {
                        // meteen beginnen: de rest van de lopende cyclus eerst, vanaf nu
                        const begin = nul + Math.floor((nu + 0.02 - nul) / D) * D, f = (nu + 0.02 - begin) / D;
                        const van = Math.min(N - 2, Math.floor(f * N)); const rest = y.slice(van);
                        if (rest.length > 1 && (1 - f) * D > 0.01) (doel[V.id](rest, d) || []).forEach(([p, w]) => { try { p.setValueCurveAtTime(w, nu + 0.02, (1 - f) * D * 0.999); } catch (e) {} });
                        start = begin + D;
                    }
                    while (start < nu + 0.3) {
                        (doel[V.id](y, d) || []).forEach(([p, w]) => { try { p.setValueCurveAtTime(w, start, D * 0.999); } catch (e) {} });
                        start += D;
                    }
                    plan.tot[V.id] = start;
                });
            };
            const timer = setInterval(tik, 60);

            // ---- het scherm
            const k = host.kast({ id: 'vormers', model: 'Vormers', naar: 'Curven in de maat die alles vormen wat je hoort, naar ShaperBox van Cableguys', breedte: 1120 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster vormrooster'; k.plaat.appendChild(rooster);
            const doelM = host.module(rooster, { id: 'doel', nr: '1', naam: 'Werkt op', breed: true, uitleg: 'Alles wat je hoort, of een of meer sporen. Een geluid op de tijdlijn staat op een spoor: kies dat spoor.' });
            const doelRij = host.rij(doelM);
            const doelLijst = document.createElement('div'); doelLijst.className = 'vormdoel'; doelM.appendChild(doelLijst);
            function tekenDoel() {
                doelRij.innerHTML = ''; doelLijst.innerHTML = '';
                const D = SWT.daw; const sporen = D ? D.project.sporen : [];
                const alles = document.createElement('button'); alles.className = 'mini' + (st.doel === 'alles' ? ' aan' : ''); alles.textContent = 'Alles wat je hoort'; alles.onclick = () => { st.doel = 'alles'; zetDoel(); bewaar(); tekenDoel(); }; doelRij.appendChild(alles);
                const sp = document.createElement('button'); sp.className = 'mini' + (st.doel === 'sporen' ? ' aan' : ''); sp.textContent = 'Deze sporen'; sp.title = 'Vink hieronder de sporen aan'; sp.onclick = () => { if (!st.sporen.length && sporen.length) st.sporen = [sporen[0].id]; st.doel = 'sporen'; zetDoel(); bewaar(); tekenDoel(); }; doelRij.appendChild(sp);
                const info = document.createElement('span'); info.className = 'swtklein'; info.textContent = st.doel === 'alles' ? 'De vormers staan tussen de uitgang en de compressor: alles wat klinkt gaat erdoorheen.' : (gerouteerd.length + ' spoor' + (gerouteerd.length === 1 ? '' : 'en') + ' door de vormers; de rest klinkt gewoon.'); doelRij.appendChild(info);
                if (!sporen.length) { doelLijst.textContent = 'Er zijn nog geen sporen.'; return; }
                sporen.forEach(x => { const l = document.createElement('label'); l.className = 'vormspoor'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = st.sporen.includes(x.id); cb.onchange = () => { st.sporen = cb.checked ? [...new Set([...st.sporen, x.id])] : st.sporen.filter(id => id !== x.id); if (st.sporen.length) st.doel = 'sporen'; zetDoel(); bewaar(); tekenDoel(); }; l.appendChild(cb); const kleur = document.createElement('i'); kleur.style.background = x.kleur || '#999'; l.appendChild(kleur); l.appendChild(document.createTextNode(x.naam || ('Spoor ' + x.id))); doelLijst.appendChild(l); });
            }
            const lijstM = host.module(rooster, { id: 'lijst', nr: '2', naam: 'Vormers', uitleg: 'Klik een vormer: hij gaat aan en je tekent zijn curve. De schakelaar ernaast zet hem uit of weer aan. Ze werken in deze volgorde.' });
            const lijst = document.createElement('div'); lijst.className = 'vormlijst'; lijstM.appendChild(lijst);
            const status = document.createElement('p'); status.className = 'swtstatus'; status.textContent = 'Bezig met laden.'; lijstM.appendChild(status);
            const curveM = host.module(rooster, { id: 'curve', nr: '3', naam: 'Curve', uitleg: 'Teken: sleep een punt, klik ergens om een punt toe te voegen, dubbelklik om er een weg te halen. Links is het begin van de cyclus, rechts het eind; onder is laag, boven is hoog.' });
            const kop = document.createElement('div'); kop.className = 'vormkop'; curveM.appendChild(kop);
            const cv = document.createElement('canvas'); cv.className = 'vormcanvas'; curveM.appendChild(cv);
            const rij = host.rij(curveM);
            const knopM = host.module(rooster, { id: 'knoppen', nr: '4', naam: 'Knoppen', uitleg: 'Lengte is hoe lang een cyclus duurt, in tellen van de studio. Diepte is hoeveel de curve doet.' });
            const rk = document.createElement('div'); rk.className = 'vormknoppen'; knopM.appendChild(rk);
            const voet = document.createElement('div'); voet.className = 'plaatvoet'; voet.innerHTML = '<span class="uitleg">De vormers lopen in de maat van de studio (tempo en klok). Staat de klok stil, dan beginnen ze bij het aanzetten. Wat je opneemt met Opnemen wat je hoort, krijgt de vormers mee.</span>'; k.plaat.appendChild(voet);

            const V = () => VORMERS.find(x => x.id === st.gekozen);
            function zetAan(id, aan) { const d = st.v[id]; d.aan = !!aan; if (d.aan) { vast[id] && vast[id](d); herstart(id); } else zetRust(id); bewaar(); tekenLijst(); tekenKnoppen(); teken(); }
            function tekenLijst() {
                lijst.innerHTML = '';
                VORMERS.forEach(x => {
                    const d = st.v[x.id]; const r = document.createElement('div'); r.className = 'vormrij' + (x.id === st.gekozen ? ' gekozen' : '') + (d.aan ? ' aan' : '');
                    const s = document.createElement('button'); s.className = 'vormschakel' + (d.aan ? ' aan' : ''); s.title = (d.aan ? 'Zet uit: ' : 'Zet aan: ') + x.naam; s.textContent = d.aan ? 'AAN' : 'uit';
                    s.onclick = (e) => { e.stopPropagation(); zetAan(x.id, !d.aan); };
                    const n = document.createElement('button'); n.className = 'vormnaam'; n.innerHTML = '<b>' + x.naam + '</b><small>' + x.naar + '</small>'; n.title = x.uitleg + ' Klik: kiezen en aanzetten.'; n.onclick = () => { st.gekozen = x.id; if (!d.aan) zetAan(x.id, true); else { bewaar(); tekenLijst(); tekenKnoppen(); teken(); } };
                    r.appendChild(s); r.appendChild(n); lijst.appendChild(r);
                });
            }
            function tekenKnoppen() {
                const x = V(), d = st.v[x.id]; rk.innerHTML = ''; kop.innerHTML = '';
                const schakel = document.createElement('button'); schakel.className = 'vormgroot' + (d.aan ? ' aan' : ''); schakel.textContent = d.aan ? x.naam + ' staat AAN' : x.naam + ' staat uit, klik om aan te zetten'; schakel.onclick = () => zetAan(x.id, !d.aan); kop.appendChild(schakel);
                const uitl = document.createElement('span'); uitl.className = 'swtklein'; uitl.textContent = ' ' + x.uitleg; kop.appendChild(uitl);
                const r1 = host.rij(rk);
                host.keuze(r1, LENGTES, String(d.lengte), v => { d.lengte = +v; vast[x.id] && vast[x.id](d); herstart(x.id); bewaar(); teken(); }, 'Hoe lang een cyclus van de curve duurt');
                host.knopje(r1, 'Diepte', 0, 1, 0.01, d.diepte, v => { d.diepte = v; herstart(x.id); bewaar(); });
                const r2 = host.rij(rk);
                (x.keuzes || []).forEach(([id, label, opties, def]) => host.keuze(r2, opties, d[id], v => { d[id] = v; vast[x.id] && vast[x.id](d); herstart(x.id); bewaar(); }, label));
                x.knoppen.forEach(([id, label, min, max, stap, def, e]) => host.knopje(r2, label, min, max, stap, d[id], v => { d[id] = v; vast[x.id] && vast[x.id](d); herstart(x.id); bewaar(); }, e));
                rij.innerHTML = '';
                host.keuze(rij, PRESETS.map(p => [p[0], p[1]]), '', v => { const p = PRESETS.find(q => q[0] === v); if (!p) return; d.punten = p[2] ? p[2].map(q => q.slice()) : Array.from({ length: 9 }, (_, i) => [i / 8, Math.random()]); herstart(x.id); bewaar(); teken(); }, 'Een beginvorm voor de curve');
                const sp = document.createElement('button'); sp.className = 'mini'; sp.textContent = 'Spiegel'; sp.title = 'De curve ondersteboven'; sp.onclick = () => { d.punten = d.punten.map(q => [q[0], 1 - q[1]]); herstart(x.id); bewaar(); teken(); }; rij.appendChild(sp);
                const om = document.createElement('button'); om.className = 'mini'; om.textContent = 'Omkeren'; om.title = 'De curve van achter naar voren'; om.onclick = () => { d.punten = d.punten.map(q => [1 - q[0], q[1]]).sort((a, b) => a[0] - b[0]); herstart(x.id); bewaar(); teken(); }; rij.appendChild(om);
                const uitK = document.createElement('button'); uitK.className = 'mini'; uitK.textContent = 'Alles uit'; uitK.title = 'Alle vormers uit'; uitK.onclick = () => { VORMERS.forEach(q => { if (st.v[q.id].aan) { st.v[q.id].aan = false; zetRust(q.id); } }); bewaar(); tekenLijst(); }; rij.appendChild(uitK);
            }
            const g = cv.getContext('2d');
            function teken() {
                const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
                const W = r.width, H = r.height, d = st.v[st.gekozen];
                g.fillStyle = '#17120c'; g.fillRect(0, 0, W, H);
                const delen = d.lengte >= 4 ? 16 : d.lengte >= 1 ? 8 : 4;
                for (let i = 1; i < delen; i++) { const x = i / delen * W; g.strokeStyle = i % (delen / 4) === 0 ? 'rgba(255,230,180,.25)' : 'rgba(255,230,180,.08)'; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
                [0.25, 0.5, 0.75].forEach(f => { g.strokeStyle = 'rgba(255,230,180,.08)'; g.beginPath(); g.moveTo(0, f * H + 0.5); g.lineTo(W, f * H + 0.5); g.stroke(); });
                const y = sampleCurve(d.punten, 200);
                g.fillStyle = 'rgba(232,181,74,.18)'; g.beginPath(); g.moveTo(0, H); for (let i = 0; i < 200; i++) g.lineTo(i / 199 * W, H - y[i] * H); g.lineTo(W, H); g.closePath(); g.fill();
                g.strokeStyle = '#e8b54a'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 200; i++) { const px = i / 199 * W, py = H - y[i] * H; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); g.lineWidth = 1;
                d.punten.forEach(p => { g.fillStyle = '#fff1cc'; g.beginPath(); g.arc(p[0] * W, H - p[1] * H, 5, 0, Math.PI * 2); g.fill(); });
                // de lopende positie
                if (d.aan) { const D = d.lengte * host.slagDuur(); const nul = (typeof klokNul !== 'undefined' && klokNul) ? klokNul : (plan.nul[st.gekozen] || c.currentTime); const f = (((c.currentTime - nul) / D) % 1 + 1) % 1; g.strokeStyle = '#ff8a4a'; g.beginPath(); g.moveTo(f * W, 0); g.lineTo(f * W, H); g.stroke(); }
            }
            let sleep = null;
            const plek = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height))]; };
            const dichtbij = (p, pt) => { const r = cv.getBoundingClientRect(); return Math.hypot((p[0] - pt[0]) * r.width, (p[1] - pt[1]) * r.height) < 10; };
            cv.addEventListener('pointerdown', e => {
                const d = st.v[st.gekozen], p = plek(e); let i = d.punten.findIndex(q => dichtbij(q, p));
                if (!d.aan) zetAan(st.gekozen, true);
                if (i < 0) { d.punten.push(p); d.punten.sort((a, b) => a[0] - b[0]); i = d.punten.indexOf(p); }
                sleep = i; cv.setPointerCapture(e.pointerId); teken();
            });
            cv.addEventListener('pointermove', e => {
                if (sleep === null) return; const d = st.v[st.gekozen], p = plek(e); const q = d.punten[sleep];
                const eerste = sleep === 0, laatste = sleep === d.punten.length - 1;
                q[1] = p[1]; if (!eerste && !laatste) q[0] = Math.max(d.punten[sleep - 1][0] + 0.005, Math.min(d.punten[sleep + 1][0] - 0.005, p[0]));
                teken();
            });
            const los = () => { if (sleep === null) return; sleep = null; herstart(st.gekozen); bewaar(); };
            cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
            cv.addEventListener('dblclick', e => { const d = st.v[st.gekozen], p = plek(e); const i = d.punten.findIndex(q => dichtbij(q, p)); if (i > 0 && i < d.punten.length - 1) { d.punten.splice(i, 1); herstart(st.gekozen); bewaar(); teken(); } });
            let loop = null; const kijk = () => { if (st.v[st.gekozen].aan) teken(); loop = requestAnimationFrame(kijk); }; loop = requestAnimationFrame(kijk);
            const rs = () => teken(); window.addEventListener('resize', rs);

            VORMERS.forEach(x => { const d = st.v[x.id]; vast[x.id] && vast[x.id](d); if (d.aan) herstart(x.id); else zetRust(x.id); });
            tekenDoel(); tekenLijst(); tekenKnoppen(); setTimeout(teken, 30);

            const weg = host.sluitBij('vormers', k, () => {
                // de keten blijft staan zolang er een vormer aan staat; anders eruit
                cancelAnimationFrame(loop); window.removeEventListener('resize', rs);
                if (!VORMERS.some(x => st.v[x.id].aan)) { clearInterval(timer); const D = SWT.daw; gerouteerd.forEach(id => D && D.ontroutes(id)); gerouteerd = []; host.weghalen(inn, uit); try { uit.disconnect(); ruisSrc.stop(); } catch (e) {} SWT._vormersAchter = null; }
                else SWT._vormersAchter = { timer, inn, uit, ruisSrc, st, gerouteerd };
                if (SWT.daw) setTimeout(() => SWT.daw.meld('mixer'), 0);
            });
            if (SWT._vormersAchter) { const A = SWT._vormersAchter; clearInterval(A.timer); (A.gerouteerd || []).forEach(id => SWT.daw && SWT.daw.ontroutes(id)); try { host.weghalen(A.inn, A.uit); A.uit.disconnect(); A.ruisSrc.stop(); } catch (e) {} SWT._vormersAchter = null; zetDoel(); }
            return { st, VORMERS, sampleCurve, inn, uit, zetDoel, tekenDoel, bewaar, zetAan, zet(id, aan) { st.v[id].aan = !!aan; if (aan) { vast[id] && vast[id](st.v[id]); herstart(id); } else zetRust(id); bewaar(); tekenLijst(); }, sluit: weg };
        }
    });
})();
