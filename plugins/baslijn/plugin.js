'use strict';
/* Baslijn: snel een vette baslijn maken.

   Kies een stijl, de toonsoort (uit je nummer) en een akkoordenschema; de plugin maakt een
   baslijn van vier maten in zestienden, speelt hem in een lus op het tempo van de studio met
   een eigen dikke bas (zaagtand, blokgolf een octaaf lager, sinus-sub, filter met envelope,
   drive) en zet hem met één knop als geluid plus noten op een pad en op de tijdlijn.
   Variatie maakt een andere versie in dezelfde stijl. Niets is overgeschreven van een bestaand
   nummer: de stijlen zijn speelwijzen (octaafbas, syncopen, offbeat, walking bass), geen riffs. */
(function () {
    // stijl: per maat een patroon van zestienden; n = toon ten opzichte van de akkoordgrond (halve tonen, 'x' = benadering van de volgende grond),
    // d = lengte in zestienden, a = accent, g = glijden naar deze noot
    const STIJLEN = [
        { id: 'boogie', naam: 'Boogie / disco', uitleg: 'Octaafbas: grond en octaaf om en om op de achtsten, met een loopje naar het volgende akkoord.', bpm: 118,
          maat: (r) => [[0, 0, 2, 1], [2, 12, 2], [4, 0, 2, 1], [6, 12, 2], [8, 0, 2, 1], [10, 12, 2], [12, r < 0.5 ? 0 : 7, 2], [14, 'x', 2]] },
        { id: 'pop80', naam: 'Pop jaren 80 (strak)', uitleg: 'Een strakke lijn op de achtsten die het hele nummer draagt, in de stijl van de grote popnummers van de jaren tachtig; mineur klinkt het best.', bpm: 117,
          maat: (r) => [[0, 0, 2, 1], [2, 0, 2], [4, 12, 2], [6, 10, 2], [8, 7, 2, 1], [10, 10, 2], [12, 12, 2], [14, r < 0.5 ? 7 : 10, 2]] },
        { id: 'funk', naam: 'Funk', uitleg: 'Syncopen, korte noten en octaafpops: de bas als slaginstrument.', bpm: 104,
          maat: (r) => [[0, 0, 1, 1], [3, 0, 1], [6, 12, 1, 1], [7, 10, 1], [8, 0, 2, 1], [11, 0, 1], [12, 12, 1], [14, r < 0.5 ? 7 : 5, 1], [15, 'x', 1]] },
        { id: 'reggae', naam: 'Reggae', uitleg: 'Tel 1 blijft leeg, lange lage noten die de maat laten wiegen.', bpm: 76,
          maat: (r) => [[2, 0, 4, 1], [6, 0, 2], [8, 7, 4, 1], [12, r < 0.5 ? 5 : 3, 2], [14, 0, 2]] },
        { id: 'house', naam: 'House', uitleg: 'De bas tussen de basdrums in: op elke "en", kort en rond.', bpm: 124,
          maat: (r) => [[2, 0, 1, 1], [6, 0, 1, 1], [10, 0, 1, 1], [14, r < 0.5 ? 0 : 12, 1, 1]] },
        { id: 'synthwave', naam: 'Synthwave', uitleg: 'Zestienden op de grondtoon, als een motor, met het octaaf aan het eind van de maat.', bpm: 110,
          maat: (r) => Array.from({ length: 16 }, (_, i) => [i, i >= 14 ? 12 : 0, 1, i % 4 === 0]) },
        { id: 'rock', naam: 'Rock', uitleg: 'Achtsten op de grondtoon, de kwint als opstap naar het volgende akkoord.', bpm: 120,
          maat: (r) => [[0, 0, 2, 1], [2, 0, 2], [4, 0, 2, 1], [6, 0, 2], [8, 0, 2, 1], [10, 0, 2], [12, 7, 2], [14, 'x', 2]] },
        { id: 'walking', naam: 'Walking bass (jazz)', uitleg: 'Kwartnoten die van akkoord naar akkoord lopen: grond, terts, kwint en een chromatische opstap.', bpm: 140,
          maat: (r) => [[0, 0, 4, 1], [4, r < 0.5 ? 4 : 3, 4], [8, 7, 4], [12, 'x', 4]] },
        { id: 'hiphop', naam: 'Hiphop (sub)', uitleg: 'Lange, diepe subnoten met een enkele glijdende opstap.', bpm: 90,
          maat: (r) => [[0, 0, 6, 1], [6, 0, 2], [8, 0, 4, 1], [12, r < 0.5 ? -2 : 3, 2, 0, 1], [14, 0, 2]] }
    ];
    // akkoordenschema's als trappen van de ladder (0 = I, 3 = IV, 4 = V, 5 = vi)
    const SCHEMAS = [['I', 'één akkoord', [0, 0, 0, 0]], ['I IV V I', 'blues en rock', [0, 3, 4, 0]], ['I V vi IV', 'pop', [0, 4, 5, 3]], ['I vi IV V', 'doo-wop', [0, 5, 3, 4]], ['i VII VI VII', 'mineur rock', [0, 6, 5, 6]], ['i iv v i', 'mineur', [0, 3, 4, 0]], ['ii V I I', 'jazz', [1, 4, 0, 0]]];
    const NAMEN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const LADDER = (naam) => { const T = SWT.theorie; const l = T && T.LADDERS && T.LADDERS[naam]; return l && l.iv ? l.iv : (naam === 'mineur' ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]); };
    const kiesLadder = (naam) => (SWT.theorie && SWT.theorie.LADDERS && SWT.theorie.LADDERS[naam]) ? naam : (naam === 'mineur' ? 'mineur' : 'majeur');

    // de baslijn: vier maten noten { stap (0..63), noot (midi), duur (zestienden), accent, glij }
    function maakLijn(stijl, grond, ladder, schema, zaad) {
        let r = zaad; const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
        const iv = LADDER(ladder), noten = [], basis = 24 + grond + (grond > 6 ? 0 : 12);   // bas rond A1 tot G3: C1 = 24, dus G t/m B een octaaf lager dan C t/m F#
        const grondVan = (trap) => basis + (iv[trap % iv.length] || 0);
        for (let m = 0; m < 4; m++) {
            const g = grondVan(schema[m]), volgende = grondVan(schema[(m + 1) % 4]);
            stijl.maat(rnd()).forEach(([stap, n, d, a, gl]) => {
                let noot;
                if (n === 'x') { noot = volgende + (volgende > g ? -1 : 1); if (Math.abs(volgende - g) <= 1) noot = g + 7; }   // chromatische opstap naar het volgende akkoord
                else noot = g + n;
                // de terts volgt de ladder (mineur of majeur): 4 wordt 3 als de ladder dat zegt
                if (n === 4 || n === 3) noot = g + (iv.includes(3) && !iv.includes(4) ? 3 : 4);
                if (n === 10 && iv.includes(11) && !iv.includes(10)) noot = g + 11;
                while (noot > 50) noot -= 12; while (noot < 29) noot += 12;
                noten.push({ stap: m * 16 + stap, noot, duur: d, accent: !!a, glij: !!gl });
            });
        }
        return noten;
    }

    // de bas-synth: één stem per noot, dik en met drive
    function bas(ctx, uit, noot, t0, duur, accent, glijVan, st) {
        const f = 440 * Math.pow(2, (noot - 69) / 12);
        const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 2 + st.open * 4;
        const open = 220 + st.open * 2600 * (accent ? 1.4 : 1) * Math.pow(f / 55, 0.3);
        filt.frequency.setValueAtTime(open, t0); filt.frequency.setTargetAtTime(Math.max(90, open * 0.22), t0 + 0.01, 0.09 + st.open * 0.08);
        const amp = ctx.createGain(); amp.gain.setValueAtTime(0.0001, t0); amp.gain.exponentialRampToValueAtTime(accent ? 0.9 : 0.65, t0 + 0.006);
        amp.gain.setValueAtTime(accent ? 0.9 : 0.65, t0 + duur - 0.03); amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duur + 0.01);
        const ws = ctx.createWaveShaper(); const n = 1024, k = new Float32Array(n), dr = 1 + st.vet * 12; for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; k[i] = Math.tanh(x * dr) / Math.tanh(dr); } ws.curve = k; ws.oversample = '2x';
        const na = ctx.createGain(); na.gain.value = 0.55 / Math.sqrt(1 + st.vet * 3);
        filt.connect(ws); ws.connect(amp); amp.connect(na); na.connect(uit);
        const oscs = [['sawtooth', 0, 0.7], ['square', -12, 0.35 + st.sub * 0.3], ['sine', -12, st.sub * 0.6]].map(([type, semi, g]) => {
            const o = ctx.createOscillator(); o.type = type; const fo = f * Math.pow(2, semi / 12);
            if (glijVan !== null && glijVan !== undefined) { const fv = 440 * Math.pow(2, (glijVan - 69) / 12) * Math.pow(2, semi / 12); o.frequency.setValueAtTime(fv, t0); o.frequency.exponentialRampToValueAtTime(fo, t0 + Math.min(0.12, duur * 0.6)); } else o.frequency.setValueAtTime(fo, t0);
            const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(filt); o.start(t0); o.stop(t0 + duur + 0.05); return o; });
        return oscs;
    }

    SWT.registreer({
        id: 'baslijn', naam: 'Baslijn', knop: 'Baslijn', groep: 'Ritme',
        uitleg: 'Snel een vette baslijn: kies een stijl, de toonsoort en een akkoordenschema, luister, varieer, en zet hem op een pad en de tijdlijn',
        open(host) {
            const c = host.ctx();
            const ts = (SWT.daw && SWT.daw.project && SWT.daw.project.toonsoort) || { grond: 9, ladder: 'mineur' };
            const st = { stijl: 'boogie', grond: ts.grond, ladder: kiesLadder(ts.ladder), schema: 2, vet: 0.35, open: 0.5, sub: 0.6, lengte: 0.85, zaad: 7, volume: 0.8 };
            try { Object.assign(st, JSON.parse(localStorage.getItem('swt-baslijn') || '{}')); } catch (e) {}
            if (!STIJLEN.some(x => x.id === st.stijl)) st.stijl = 'boogie';
            const bewaar = () => { try { localStorage.setItem('swt-baslijn', JSON.stringify(st)); } catch (e) {} };
            const uit = c.createGain(); uit.gain.value = st.volume; const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6; uit.connect(comp); comp.connect(host.uitgang());
            const stijl = () => STIJLEN.find(x => x.id === st.stijl);
            let lijn = maakLijn(stijl(), st.grond, st.ladder, SCHEMAS[st.schema][2], st.zaad);
            const herbouw = () => { lijn = maakLijn(stijl(), st.grond, st.ladder, SCHEMAS[st.schema][2], st.zaad); teken(); };

            // ---- spelen in de maat van de studio
            let speelt = false, timer = null, volgendeStap = 0, nul = 0, vorigeNoot = null;
            const stapDuur = () => host.slagDuur() / 4;
            const plan = () => {
                const nu = c.currentTime, sd = stapDuur();
                while (nul + volgendeStap * sd < nu + 0.15) {
                    const stap = volgendeStap % 64; const t = nul + volgendeStap * sd;
                    lijn.filter(x => x.stap === stap).forEach(x => { if (t >= nu - 0.05) bas(c, uit, x.noot, Math.max(t, nu), x.duur * sd * st.lengte, x.accent, x.glij ? vorigeNoot : null, st); vorigeNoot = x.noot; });
                    volgendeStap++;
                }
            };
            const start = () => { if (speelt) return; if (c.state !== 'running') c.resume(); host.klok(); const kn = (typeof klokNul !== 'undefined' && klokNul) ? klokNul : c.currentTime + 0.05; const sd = stapDuur(); nul = kn + Math.ceil((c.currentTime + 0.05 - kn) / (sd * 16)) * sd * 16; volgendeStap = 0; vorigeNoot = null; speelt = true; timer = setInterval(plan, 50); plan(); tekenKnoppen(); };
            const stop = () => { speelt = false; clearInterval(timer); timer = null; tekenKnoppen(); };

            // ---- naar een pad en de tijdlijn: het geluid offline gerenderd, plus de noten als pianorol
            async function naarPad() {
                const sd = stapDuur(); const duur = 64 * sd + 0.6; const oc = new OfflineAudioContext(2, Math.ceil(c.sampleRate * duur), c.sampleRate);
                const g = oc.createGain(); g.gain.value = st.volume; const cp = oc.createDynamicsCompressor(); cp.threshold.value = -10; cp.ratio.value = 6; g.connect(cp); cp.connect(oc.destination);
                let vorige = null; lijn.forEach(x => { bas(oc, g, x.noot, x.stap * sd, x.duur * sd * st.lengte, x.accent, x.glij ? vorige : null, st); vorige = x.noot; });
                const buf = await oc.startRendering();
                const noten = lijn.map(x => ({ t: x.stap * sd, noot: x.noot, duur: x.duur * sd * st.lengte, kracht: x.accent ? 1 : 0.75 }));
                const j = host.naarPad(buf, 'Bas ' + stijl().naam, noten, 0, 24 + st.grond + (st.grond > 6 ? 0 : 12));
                melding.textContent = 'De baslijn staat op pad ' + (j + 1) + ', met de noten in de pianorol. Gebruik "Naar een nieuw spoor" bij het pad om hem op de tijdlijn te zetten.';
            }

            // ---- scherm
            const k = host.kast({ id: 'baslijn', model: 'Baslijn', naar: 'Snel een vette baslijn: stijl, toonsoort, akkoorden, luisteren, variëren, naar de tijdlijn', breedte: 1120 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster basrooster'; k.plaat.appendChild(rooster);
            const sm = host.module(rooster, { id: 'stijl', nr: '1', naam: 'Stijl', uitleg: 'Hoe de bas speelt. Elke stijl heeft een eigen tempo-advies; het tempo zelf staat in de studio.' });
            const stijlen = document.createElement('div'); stijlen.className = 'orklijst'; sm.appendChild(stijlen);
            const uitlegEl = document.createElement('p'); uitlegEl.className = 'swtstatus'; sm.appendChild(uitlegEl);
            const tm = host.module(rooster, { id: 'toon', nr: '2', naam: 'Toonsoort en akkoorden', uitleg: 'De toonsoort komt uit je nummer. Het schema is één akkoord per maat, vier maten.' });
            const r2 = host.rij(tm);
            host.keuze(r2, NAMEN.map((n, i) => [String(i), n]), String(st.grond), v => { st.grond = +v; bewaar(); herbouw(); }, 'De grondtoon');
            host.keuze(r2, [['majeur', 'majeur'], ['mineur', 'mineur']], st.ladder, v => { st.ladder = v; bewaar(); herbouw(); }, 'Majeur of mineur');
            host.keuze(r2, SCHEMAS.map((s, i) => [String(i), s[0] + ' (' + s[1] + ')']), String(st.schema), v => { st.schema = +v; bewaar(); herbouw(); }, 'Het akkoordenschema, als trappen in de toonsoort');
            const km = host.module(rooster, { id: 'klank', nr: '3', naam: 'Klank', uitleg: 'Vet is de drive, Open het filter, Sub het octaaf eronder, Lengte hoe lang elke noot klinkt.' });
            const r3 = host.rij(km);
            host.knopje(r3, 'Vet', 0, 1, 0.01, st.vet, v => { st.vet = v; bewaar(); });
            host.knopje(r3, 'Open', 0, 1, 0.01, st.open, v => { st.open = v; bewaar(); });
            host.knopje(r3, 'Sub', 0, 1, 0.01, st.sub, v => { st.sub = v; bewaar(); });
            host.knopje(r3, 'Lengte', 0.3, 1.1, 0.01, st.lengte, v => { st.lengte = v; bewaar(); });
            host.knopje(r3, 'Volume', 0, 1, 0.01, st.volume, v => { st.volume = v; uit.gain.setTargetAtTime(v, c.currentTime, 0.02); bewaar(); });
            const pm = host.module(rooster, { id: 'spelen', nr: '4', naam: 'Spelen', breed: true, uitleg: 'Speel loopt mee met het tempo en de klok van de studio; Variatie maakt een andere lijn in dezelfde stijl.' });
            const cv = document.createElement('canvas'); cv.className = 'vormcanvas bascanvas'; pm.appendChild(cv);
            const r4 = host.rij(pm);
            const speelK = document.createElement('button'); speelK.className = 'mini spgroot'; r4.appendChild(speelK); speelK.onclick = () => speelt ? stop() : start();
            const varK = document.createElement('button'); varK.className = 'mini'; varK.textContent = 'Variatie'; varK.title = 'Een andere lijn in dezelfde stijl'; varK.onclick = () => { st.zaad = Math.floor(Math.random() * 100000); bewaar(); herbouw(); }; r4.appendChild(varK);
            const tempoK = document.createElement('button'); tempoK.className = 'mini'; tempoK.title = 'Zet het tempo van de studio op het advies van deze stijl'; r4.appendChild(tempoK);
            tempoK.onclick = () => { const b = document.getElementById('bpm') || document.querySelector('input[type=number][id*=empo], #dawTempo'); if (b) { b.value = stijl().bpm; b.dispatchEvent(new Event('change', { bubbles: true })); b.dispatchEvent(new Event('input', { bubbles: true })); melding.textContent = 'Tempo op ' + stijl().bpm + '.'; } else melding.textContent = 'Zet het tempo bovenin op ' + stijl().bpm + '.'; };
            const padK = document.createElement('button'); padK.className = 'mini'; padK.textContent = 'Naar pad en tijdlijn'; padK.title = 'Het geluid van vier maten plus de noten op een pad en op een nieuw spoor'; padK.onclick = () => naarPad(); r4.appendChild(padK);
            const melding = document.createElement('span'); melding.className = 'swtklein'; r4.appendChild(melding);
            const voet = document.createElement('div'); voet.className = 'plaatvoet'; voet.innerHTML = '<span class="uitleg">De stijlen zijn speelwijzen (octaafbas, syncopen, offbeat, walking bass), geen riffs uit bestaande nummers. Vet en Open mogen best ver open: dat is wat een baslijn vet maakt.</span>'; k.plaat.appendChild(voet);

            function tekenStijlen() { stijlen.innerHTML = ''; STIJLEN.forEach(x => { const b = document.createElement('button'); b.className = 'orkknop' + (x.id === st.stijl ? ' aan' : ''); b.textContent = x.naam; b.title = x.uitleg + ' Tempo-advies ' + x.bpm + '.'; b.onclick = () => { st.stijl = x.id; bewaar(); herbouw(); tekenStijlen(); }; stijlen.appendChild(b); }); uitlegEl.textContent = stijl().uitleg + ' Tempo-advies: ' + stijl().bpm + '.'; tempoK.textContent = 'Tempo ' + stijl().bpm; }
            function tekenKnoppen() { speelK.textContent = speelt ? '■ Stop' : '▶ Speel'; }
            const g2 = cv.getContext('2d');
            function teken() {
                const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; g2.setTransform(dpr, 0, 0, dpr, 0, 0); const W = r.width, H = r.height;
                g2.fillStyle = '#17120c'; g2.fillRect(0, 0, W, H);
                for (let i = 0; i <= 64; i += 4) { const x = i / 64 * W; g2.strokeStyle = i % 16 === 0 ? 'rgba(255,230,180,.35)' : 'rgba(255,230,180,.1)'; g2.beginPath(); g2.moveTo(x + 0.5, 0); g2.lineTo(x + 0.5, H); g2.stroke(); }
                const lo = 27, hi = 52;
                lijn.forEach(x => { const px = x.stap / 64 * W, pw = x.duur * st.lengte / 64 * W, py = H - (x.noot - lo) / (hi - lo) * H; g2.fillStyle = x.accent ? '#e8b54a' : 'rgba(232,181,74,.6)'; g2.fillRect(px + 1, py - 5, Math.max(3, pw - 2), 10); });
                for (let m = 0; m < 4; m++) { g2.fillStyle = 'rgba(255,236,200,.7)'; g2.font = '11px "Segoe UI", Helvetica, Arial'; const trap = SCHEMAS[st.schema][2][m]; const iv = LADDER(st.ladder); g2.fillText(NAMEN[(st.grond + (iv[trap % iv.length] || 0)) % 12], m / 4 * W + 4, 14); }
                if (speelt) { const sd = stapDuur(); const f = (((c.currentTime - nul) / (64 * sd)) % 1 + 1) % 1; g2.strokeStyle = '#ff8a4a'; g2.beginPath(); g2.moveTo(f * W, 0); g2.lineTo(f * W, H); g2.stroke(); }
            }
            let loop = null; const kijk = () => { if (speelt) teken(); loop = requestAnimationFrame(kijk); }; loop = requestAnimationFrame(kijk);
            const rs = () => teken(); window.addEventListener('resize', rs);
            tekenStijlen(); tekenKnoppen(); setTimeout(teken, 30);
            const weg = host.sluitBij('baslijn', k, () => { stop(); cancelAnimationFrame(loop); window.removeEventListener('resize', rs); setTimeout(() => { try { comp.disconnect(); } catch (e) {} }, 1500); });
            return { st, start, stop, naarPad, lijn: () => lijn, stijlen: STIJLEN, maakLijn, bas: (noot, duur) => bas(c, uit, noot, c.currentTime, duur || 0.4, true, null, st), uit: comp, sluit: weg };
        }
    });
})();
