'use strict';
/* Insert-effecten voor de kanaalstroken, zoals de inserts in Logic (Anne, 11-11-2026: "meestal kun je in de
   mixer effecten toevoegen"). Elk spoor en de uitgang hebben een rij effecten die live in de keten zitten:
   spoor: pan -> inserts -> (Vormers) -> uitgang; uitgang: master -> inserts -> de uitgang van de studio.
   Elk effect: maak(ctx) geeft { inn, uit, zet(naam, waarde), weg() }; de knoppen staan in params. */
(function () {
    const P = (label, min, max, standaard, stap, eenheid) => ({ label, min, max, standaard, stap: stap || 0.01, eenheid: eenheid || '' });
    const glad = (param, v, c) => { try { param.setTargetAtTime(v, c.currentTime, 0.02); } catch (e) { param.value = v; } };
    // droog en nat naast elkaar, met een mix-knop
    function drywet(c) {
        const inn = c.createGain(), uit = c.createGain(), droog = c.createGain(), nat = c.createGain();
        inn.connect(droog); droog.connect(uit); nat.connect(uit); nat.gain.value = 0;
        return { inn, uit, droog, nat, mix(v) { glad(droog.gain, 1 - v * 0.5, c); glad(nat.gain, v, c); } };
    }
    function lfo(c, hz, diepte, doel) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz; const g = c.createGain(); g.gain.value = diepte; o.connect(g); g.connect(doel); o.start(); return { o, g, weg() { try { o.stop(); } catch (e) {} } }; }
    const tanhCurve = (drive) => { const n = 2048, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; k[i] = Math.tanh(x * drive) / Math.tanh(drive); } return k; };
    const trapCurve = (bits) => { const n = 4096, k = new Float32Array(n), st = Math.pow(2, bits); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; k[i] = Math.round(x * st / 2) / (st / 2); } return k; };

    const I = SWT.INSERTS = {};
    I.echo = { naam: 'Echo', uitleg: 'Een vertraging die terugkomt, steeds iets doffer', params: { tijd: P('Tijd', 0.05, 1.5, 0.375, 0.005, 's'), terug: P('Terug', 0, 0.9, 0.4), toon: P('Toon', 300, 8000, 3000, 10, 'Hz'), mix: P('Mix', 0, 1, 0.35) },
        maak(c) { const w = drywet(c); const d = c.createDelay(3); const f = c.createBiquadFilter(); f.type = 'lowpass'; const t = c.createGain(); w.inn.connect(d); d.connect(f); f.connect(t); t.connect(d); f.connect(w.nat);
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'tijd') glad(d.delayTime, v, c); else if (k === 'terug') glad(t.gain, v, c); else if (k === 'toon') glad(f.frequency, v, c); else if (k === 'mix') w.mix(v); } }; } };
    I.galm = { naam: 'Galm', uitleg: 'Een ruimte om het geluid heen', params: { grootte: P('Grootte', 0.3, 6, 2, 0.1, 's'), toon: P('Toon', 500, 12000, 5000, 10, 'Hz'), mix: P('Mix', 0, 1, 0.3) },
        maak(c) { const w = drywet(c); const f = c.createBiquadFilter(); f.type = 'lowpass'; let g = SWT.host.galm(2); w.inn.connect(g); g.connect(f); f.connect(w.nat); let timer = null;
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'grootte') { clearTimeout(timer); timer = setTimeout(() => { try { g.disconnect(); w.inn.disconnect(g); } catch (e) {} g = SWT.host.galm(v); w.inn.connect(g); g.connect(f); }, 150); } else if (k === 'toon') glad(f.frequency, v, c); else if (k === 'mix') w.mix(v); } }; } };
    I.vervormer = { naam: 'Vervormer', uitleg: 'Overstuurd, van warm tot ruig', params: { drive: P('Drive', 1, 40, 8, 0.5), toon: P('Toon', 500, 12000, 4000, 10, 'Hz'), mix: P('Mix', 0, 1, 1) },
        maak(c) { const w = drywet(c); const ws = c.createWaveShaper(); ws.oversample = '4x'; ws.curve = tanhCurve(8); const f = c.createBiquadFilter(); f.type = 'lowpass'; const na = c.createGain(); na.gain.value = 0.7; w.inn.connect(ws); ws.connect(f); f.connect(na); na.connect(w.nat);
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'drive') ws.curve = tanhCurve(v); else if (k === 'toon') glad(f.frequency, v, c); else if (k === 'mix') w.mix(v); } }; } };
    I.kraak = { naam: 'Kraak', uitleg: 'Minder bits: korrelig en lo-fi', params: { bits: P('Bits', 2, 12, 6, 1), dof: P('Dof', 500, 16000, 6000, 10, 'Hz'), mix: P('Mix', 0, 1, 1) },
        maak(c) { const w = drywet(c); const ws = c.createWaveShaper(); ws.curve = trapCurve(6); const f = c.createBiquadFilter(); f.type = 'lowpass'; w.inn.connect(ws); ws.connect(f); f.connect(w.nat);
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'bits') ws.curve = trapCurve(Math.round(v)); else if (k === 'dof') glad(f.frequency, v, c); else if (k === 'mix') w.mix(v); } }; } };
    I.filter = { naam: 'Filter', uitleg: 'Laag, band of hoog doorlaten, met resonantie', params: { stand: P('Stand (0 laag, 1 band, 2 hoog)', 0, 2, 0, 1), toon: P('Toon', 40, 16000, 1200, 5, 'Hz'), piek: P('Piek', 0.3, 18, 1, 0.1) },
        maak(c) { const f = c.createBiquadFilter(); f.type = 'lowpass'; const inn = c.createGain(); inn.connect(f);
            return { inn, uit: f, zet(k, v) { if (k === 'stand') f.type = ['lowpass', 'bandpass', 'highpass'][Math.round(v)] || 'lowpass'; else if (k === 'toon') glad(f.frequency, v, c); else if (k === 'piek') glad(f.Q, v, c); } }; } };
    I.chorus = { naam: 'Chorus', uitleg: 'Breder en zwevend, als meer stemmen tegelijk', params: { snelheid: P('Snelheid', 0.05, 5, 0.6, 0.01, 'Hz'), diepte: P('Diepte', 0, 0.01, 0.004, 0.0002, 's'), mix: P('Mix', 0, 1, 0.5) },
        maak(c) { const w = drywet(c); const d = c.createDelay(0.1); d.delayTime.value = 0.025; const l = lfo(c, 0.6, 0.004, d.delayTime); w.inn.connect(d); d.connect(w.nat);
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'snelheid') glad(l.o.frequency, v, c); else if (k === 'diepte') glad(l.g.gain, v, c); else if (k === 'mix') w.mix(v); }, weg: () => l.weg() }; } };
    I.flanger = { naam: 'Flanger', uitleg: 'Een straaljager die langzaam overvliegt', params: { snelheid: P('Snelheid', 0.02, 3, 0.25, 0.01, 'Hz'), terug: P('Terug', 0, 0.9, 0.5), mix: P('Mix', 0, 1, 0.5) },
        maak(c) { const w = drywet(c); const d = c.createDelay(0.05); d.delayTime.value = 0.004; const t = c.createGain(); t.gain.value = 0.5; const l = lfo(c, 0.25, 0.0025, d.delayTime); w.inn.connect(d); d.connect(t); t.connect(d); d.connect(w.nat);
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'snelheid') glad(l.o.frequency, v, c); else if (k === 'terug') glad(t.gain, v, c); else if (k === 'mix') w.mix(v); }, weg: () => l.weg() }; } };
    I.phaser = { naam: 'Phaser', uitleg: 'Golvende kammen door het geluid', params: { snelheid: P('Snelheid', 0.05, 5, 0.4, 0.01, 'Hz'), diepte: P('Diepte', 0, 1500, 700, 10, 'Hz'), mix: P('Mix', 0, 1, 0.6) },
        maak(c) { const w = drywet(c); const fs = [0, 1, 2, 3].map(() => { const f = c.createBiquadFilter(); f.type = 'allpass'; f.frequency.value = 900; f.Q.value = 0.7; return f; }); let vorige = w.inn; fs.forEach(f => { vorige.connect(f); vorige = f; }); vorige.connect(w.nat);
            const l = lfo(c, 0.4, 700, fs[0].frequency); fs.slice(1).forEach(f => l.g.connect(f.frequency));
            return { inn: w.inn, uit: w.uit, zet(k, v) { if (k === 'snelheid') glad(l.o.frequency, v, c); else if (k === 'diepte') glad(l.g.gain, v, c); else if (k === 'mix') w.mix(v); }, weg: () => l.weg() }; } };
    I.tremolo = { naam: 'Tremolo', uitleg: 'Het volume golft op en neer', params: { snelheid: P('Snelheid', 0.1, 20, 5, 0.1, 'Hz'), diepte: P('Diepte', 0, 1, 0.6) },
        maak(c) { const g = c.createGain(); g.gain.value = 0.7; const l = lfo(c, 5, 0.3, g.gain); const inn = c.createGain(); inn.connect(g);
            return { inn, uit: g, zet(k, v) { if (k === 'snelheid') glad(l.o.frequency, v, c); else if (k === 'diepte') { glad(g.gain, 1 - v / 2, c); glad(l.g.gain, v / 2, c); } }, weg: () => l.weg() }; } };
    I.compressor = { naam: 'Compressor', uitleg: 'Strakker en gelijkmatiger, harder waar het zacht is', params: { drempel: P('Drempel', -60, 0, -24, 1, 'dB'), ratio: P('Ratio', 1, 20, 4, 0.5), winst: P('Winst', 0, 4, 1.5, 0.05) },
        maak(c) { const k = c.createDynamicsCompressor(); k.attack.value = 0.005; k.release.value = 0.15; const g = c.createGain(); k.connect(g); const inn = c.createGain(); inn.connect(k);
            return { inn, uit: g, zet(n, v) { if (n === 'drempel') glad(k.threshold, v, c); else if (n === 'ratio') glad(k.ratio, v, c); else if (n === 'winst') glad(g.gain, v, c); } }; } };
    I.eq = { naam: 'EQ', uitleg: 'Laag, midden en hoog bijsturen', params: { laag: P('Laag', -15, 15, 0, 0.5, 'dB'), midden: P('Midden', -15, 15, 0, 0.5, 'dB'), hoog: P('Hoog', -15, 15, 0, 0.5, 'dB') },
        maak(c) { const l = c.createBiquadFilter(); l.type = 'lowshelf'; l.frequency.value = 220; const m = c.createBiquadFilter(); m.type = 'peaking'; m.frequency.value = 1100; m.Q.value = 0.9; const h = c.createBiquadFilter(); h.type = 'highshelf'; h.frequency.value = 4200; l.connect(m); m.connect(h); const inn = c.createGain(); inn.connect(l);
            return { inn, uit: h, zet(k, v) { glad({ laag: l, midden: m, hoog: h }[k].gain, v, c); } }; } };
    I.breedte = { naam: 'Breedte', uitleg: 'Smaller (mono) of breder dan het is', params: { breedte: P('Breedte', 0, 2, 1.3, 0.05) },
        maak(c) { const inn = c.createGain(); const sp = c.createChannelSplitter(2); const me = c.createChannelMerger(2); const ll = c.createGain(), lr = c.createGain(), rl = c.createGain(), rr = c.createGain(); inn.connect(sp);
            sp.connect(ll, 0); sp.connect(rl, 0); sp.connect(lr, 1); sp.connect(rr, 1); ll.connect(me, 0, 0); lr.connect(me, 0, 0); rl.connect(me, 0, 1); rr.connect(me, 0, 1);
            const zet = (w) => { glad(ll.gain, 0.5 + 0.5 * w, c); glad(rr.gain, 0.5 + 0.5 * w, c); glad(lr.gain, 0.5 - 0.5 * w, c); glad(rl.gain, 0.5 - 0.5 * w, c); }; zet(1.3);
            return { inn, uit: me, zet(k, v) { if (k === 'breedte') zet(v); } }; } };
    I.poort = { naam: 'Poort', uitleg: 'Zachte stukken weg: alleen wat boven de drempel komt klinkt', params: { drempel: P('Drempel', -60, -5, -35, 1, 'dB'), los: P('Loslaten', 0.02, 0.6, 0.12, 0.01, 's') },
        maak(c) { const inn = c.createGain(); const g = c.createGain(); inn.connect(g); const an = c.createAnalyser(); an.fftSize = 256; inn.connect(an); const buf = new Float32Array(an.fftSize); let drempel = -35, los = 0.12, open = 1, timer;
            const kijk = () => { an.getFloatTimeDomainData(buf); let som = 0; for (let i = 0; i < buf.length; i++) som += buf[i] * buf[i]; const db = 20 * Math.log10(Math.sqrt(som / buf.length) + 1e-9); const doel = db > drempel ? 1 : 0; if (doel !== open) { open = doel; g.gain.setTargetAtTime(doel, c.currentTime, doel ? 0.004 : los / 3); } };
            timer = setInterval(kijk, 12);
            return { inn, uit: g, zet(k, v) { if (k === 'drempel') drempel = v; else if (k === 'los') los = v; }, weg: () => clearInterval(timer) }; } };
    // Stapjes, naar Step FX van Logic (Anne, 11-11-2026: "maak er een effect van die je kunt tunen"): het raster van de
    // sequencer als effect. Per stap een waarde voor Volume (poort), Filter en Pan; gepland op de klok van de studio.
    const STAP_PRESETS = {
        'Poort op de achtsten': { volume: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0] },
        'Offbeat': { volume: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1] },
        'Pomp': { volume: [0.2, 0.5, 0.8, 1, 0.2, 0.5, 0.8, 1, 0.2, 0.5, 0.8, 1, 0.2, 0.5, 0.8, 1] },
        'Galop': { volume: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0] },
        'Trance': { volume: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1], filter: [1, .3, .6, 1, .3, .8, .3, 1, 1, .3, .6, 1, .3, .8, .3, 1] },
        'Filter golf': { filter: [0, .15, .3, .45, .6, .75, .9, 1, 1, .9, .75, .6, .45, .3, .15, 0] },
        'Pan heen en weer': { pan: [0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1] },
        'Alles open': { volume: Array(16).fill(1), filter: Array(16).fill(1), pan: Array(16).fill(0.5) }
    };
    const leegPatroon = (n) => ({ n: n || 16, volume: Array(n || 16).fill(1), filter: Array(n || 16).fill(1), pan: Array(n || 16).fill(0.5) });
    I.stapjes = { naam: 'Stapjes', uitleg: 'Het raster van de sequencer als effect: volume, filter en pan per stap, in de maat', breed: true,
        params: { stap: P('Stap (tellen)', 0.125, 1, 0.25, 0.125), glad: P('Glad', 0, 1, 0.15, 0.01), filterDiepte: P('Filter diepte', 0, 1, 0.7, 0.01), panDiepte: P('Pan diepte', 0, 1, 0.8, 0.01), swing: P('Swing', 0, 0.5, 0, 0.01), patroon: { type: 'patroon', standaard: Object.assign(leegPatroon(16), { volume: STAP_PRESETS['Poort op de achtsten'].volume.slice() }) } },
        maak(c) {
            const inn = c.createGain(); const g = c.createGain(); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.6; f.frequency.value = 16000; const pan = c.createStereoPanner();
            inn.connect(g); g.connect(f); f.connect(pan);
            const st = { stap: 0.25, glad: 0.15, filterDiepte: 0.7, panDiepte: 0.8, swing: 0, patroon: leegPatroon(16) };
            const plan = { tot: 0, nul: 0 }; const R = 16;   // monsters per stap
            const curven = () => {
                const P = st.patroon, n = P.n || 16, N = n * R; const vol = new Float32Array(N), fil = new Float32Array(N), pn = new Float32Array(N);
                const waarde = (rij, i) => { const a = P[rij] || []; const v = a[i % n]; return v === undefined ? (rij === 'pan' ? 0.5 : 1) : v; };
                for (let i = 0; i < n; i++) {
                    const swingVerschuif = (i % 2) ? st.swing : 0;   // de even stap komt later: verschuiving in monsters
                    for (let j = 0; j < R; j++) {
                        let k = i * R + j - Math.round(swingVerschuif * R); if (k < 0) k += N; if (k >= N) k -= N;
                        const t = j / R; const m = Math.max(0.02, st.glad);   // glad: hoe lang de overgang van de vorige naar deze stap duurt
                        const meng = Math.min(1, t / m);
                        const v = (rij) => waarde(rij, i - 1) * (1 - meng) + waarde(rij, i) * meng;
                        vol[k] = v('volume'); fil[k] = 200 * Math.pow(2, (1 - st.filterDiepte * (1 - v('filter'))) * 6.3); pn[k] = (v('pan') - 0.5) * 2 * st.panDiepte;
                    }
                }
                return [[g.gain, vol], [f.frequency, fil], [pan.pan, pn]];
            };
            let cache = null;
            const tik = () => {
                const nu = c.currentTime; const n = st.patroon.n || 16; const D = n * st.stap * SWT.host.slagDuur();
                const nul = (typeof klokNul !== 'undefined' && klokNul) ? klokNul : (plan.nul || (plan.nul = nu));
                if (!cache) cache = curven();
                let start = plan.tot || 0;
                if (start < nu) {
                    const begin = nul + Math.floor((nu + 0.02 - nul) / D) * D, fr = (nu + 0.02 - begin) / D;
                    cache.forEach(([p, w]) => { const van = Math.min(w.length - 2, Math.floor(fr * w.length)); const rest = w.slice(van); if (rest.length > 1 && (1 - fr) * D > 0.01) { try { p.setValueCurveAtTime(rest, nu + 0.02, (1 - fr) * D * 0.999); } catch (e) {} } });
                    start = begin + D;
                }
                while (start < nu + 0.3) { cache.forEach(([p, w]) => { try { p.setValueCurveAtTime(w, start, D * 0.999); } catch (e) {} }); start += D; }
                plan.tot = start;
            };
            const opnieuw = () => { cache = null; const nu = c.currentTime; [g.gain, f.frequency, pan.pan].forEach(p => { try { p.cancelScheduledValues(nu); } catch (e) {} }); plan.tot = 0; };
            const timer = setInterval(tik, 60);
            return { inn, uit: pan, st, zet(k, v) { if (k === 'patroon') st.patroon = JSON.parse(JSON.stringify(v)); else st[k] = v; opnieuw(); },
                     stapNu() { const n = st.patroon.n || 16; const D = n * st.stap * SWT.host.slagDuur(); const nul = (typeof klokNul !== 'undefined' && klokNul) ? klokNul : plan.nul; if (!nul) return -1; return Math.floor((((c.currentTime - nul) / D) % 1 + 1) % 1 * n); },
                     weg: () => clearInterval(timer) }; },
        // het eigen venster: raster met drie rijen, presets, 16 of 32 stappen
        paneel(root, ins, zet, el, lijf) {
            const P = ins.p.patroon || (ins.p.patroon = leegPatroon(16)); const n = P.n || 16;
            const kop = el('div', 'stapkop'); root.appendChild(kop);
            const presets = el('select'); presets.add(new Option('Beginvorm ...', '')); Object.keys(STAP_PRESETS).forEach(k => presets.add(new Option(k, k))); presets.title = 'Een begin om van te vertrekken';
            presets.onchange = () => { const pr = STAP_PRESETS[presets.value]; presets.value = ''; if (!pr) return; const nn = P.n || 16; Object.entries(pr).forEach(([rij, w]) => { P[rij] = Array.from({ length: nn }, (_, i) => w[i % w.length]); }); zet({ patroon: P }); teken(); };
            kop.appendChild(presets);
            [16, 32].forEach(k => { const b = el('button', 'mini' + (n === k ? ' aan' : ''), k + ' stappen'); b.onclick = () => { const oud = P.n || 16; ['volume', 'filter', 'pan'].forEach(rij => { P[rij] = Array.from({ length: k }, (_, i) => (P[rij] || [])[i % oud] === undefined ? (rij === 'pan' ? 0.5 : 1) : P[rij][i % oud]); }); P.n = k; zet({ patroon: P }); [...kop.querySelectorAll('button')].forEach(x => x.classList.toggle('aan', x.textContent === k + ' stappen')); teken(); }; kop.appendChild(b); });
            const uitleg = el('span', 'swtklein', 'Klik: aan of uit. Sleep omhoog of omlaag: de waarde. De rode stap is waar de muziek nu is.'); kop.appendChild(uitleg);
            const raster = el('div', 'stapraster'); root.appendChild(raster);
            const RIJEN = [['volume', 'Volume', 'Hoe hard deze stap klinkt (0 is dicht: een poort)'], ['filter', 'Filter', 'Hoe open het filter staat: laag is dof'], ['pan', 'Pan', 'Links (onder), midden, rechts (boven)']];
            let cellen = {};
            function teken() {
                raster.innerHTML = ''; cellen = {}; const nn = P.n || 16;
                raster.style.setProperty('--n', nn);
                RIJEN.forEach(([rij, naam, tip]) => {
                    const r = el('div', 'staprij'); const lab = el('b', '', naam); lab.title = tip; r.appendChild(lab); cellen[rij] = [];
                    for (let i = 0; i < nn; i++) {
                        const cel = el('div', 'stapcel' + (i % 4 === 0 ? ' tel' : '')); const vul = el('i'); cel.appendChild(vul); const v = (P[rij] || [])[i]; const w = v === undefined ? (rij === 'pan' ? 0.5 : 1) : v;
                        vul.style.height = Math.round(w * 100) + '%'; cel.classList.toggle('uit', rij !== 'pan' && w <= 0.001); cel.title = naam + ' stap ' + (i + 1) + ': ' + Math.round(w * 100) + '%';
                        let y0 = null, w0 = w, bewogen = false;
                        cel.onpointerdown = (e) => { y0 = e.clientY; w0 = (P[rij] || [])[i]; if (w0 === undefined) w0 = rij === 'pan' ? 0.5 : 1; bewogen = false; cel.setPointerCapture(e.pointerId); e.preventDefault(); };
                        cel.onpointermove = (e) => { if (y0 === null) return; const dy = y0 - e.clientY; if (Math.abs(dy) < 3 && !bewogen) return; bewogen = true; const nw = Math.max(0, Math.min(1, w0 + dy / 60)); P[rij][i] = Math.round(nw * 100) / 100; vul.style.height = Math.round(nw * 100) + '%'; cel.classList.toggle('uit', rij !== 'pan' && nw <= 0.001); cel.title = naam + ' stap ' + (i + 1) + ': ' + Math.round(nw * 100) + '%'; };
                        cel.onpointerup = () => { if (y0 === null) return; y0 = null; if (!bewogen) { const nu = P[rij][i] === undefined ? (rij === 'pan' ? 0.5 : 1) : P[rij][i]; P[rij][i] = rij === 'pan' ? (nu < 0.25 ? 0.5 : nu < 0.75 ? 1 : 0) : (nu > 0.001 ? 0 : 1); const nw = P[rij][i]; vul.style.height = Math.round(nw * 100) + '%'; cel.classList.toggle('uit', rij !== 'pan' && nw <= 0.001); } zet({ patroon: P }); };
                        r.appendChild(cel); cellen[rij].push(cel);
                    }
                    raster.appendChild(r);
                });
            }
            teken();
            // de lopende stap
            let raf; const loop = () => { if (!root.isConnected) return; const nd = lijf && lijf(); const k = nd && nd.stapNu ? nd.stapNu() : -1; Object.values(cellen).forEach(rij => rij.forEach((c, i) => c.classList.toggle('nu', i === k))); raf = requestAnimationFrame(loop); }; loop();
        } };
    SWT.insertLijst = () => ['stapjes', 'eq', 'compressor', 'filter', 'vervormer', 'kraak', 'echo', 'galm', 'chorus', 'flanger', 'phaser', 'tremolo', 'breedte', 'poort'].map(id => ({ id, naam: I[id].naam, uitleg: I[id].uitleg }));

    // ---------------------------------------------------------------- in de motor van de DAW
    function koppel() {
        const D = SWT.daw; if (!D || D._bouwInserts) return !!D;
        // de keten van een spoor (s) of de uitgang (null) opnieuw bouwen
        D._bouwInserts = function (s) {
            const m = this._master(); const c = m.c;
            const b = s ? this.bus(s) : m; const lijst = (s ? (s.inserts || []) : (this.project.uitInserts || []));
            (b._keten || []).forEach(x => { try { x.uit.disconnect(); x.weg && x.weg(); } catch (e) {} });
            const bron = s ? b.pan : m.inn; try { bron.disconnect(); } catch (e) {}
            if (s) { bron.connect(b.an); bron.connect(b.galm); bron.connect(b.echo); }
            let vorige = bron; b._keten = [];
            lijst.forEach((ins, idx) => {
                const def = I[ins.id]; if (!def || ins.aan === false) return;
                let n; try { n = def.maak(c); } catch (e) { console.warn('insert ' + ins.id, e); return; }
                Object.entries(def.params).forEach(([k, pd]) => n.zet(k, ins.p && ins.p[k] !== undefined ? ins.p[k] : pd.standaard));
                vorige.connect(n.inn); vorige = n.uit; n.idx = idx; n.id = ins.id; b._keten.push(n);
            });
            b._einde = vorige;
            if (s) vorige.connect(b._om || m.inn); else { vorige.connect(SWT.host.uitgang()); vorige.connect(m.an); }   // de meter van de uitgang na de inserts
        };
        D.inserts = function (sid) { return sid === null ? (this.project.uitInserts || (this.project.uitInserts = [])) : ((this.spoor(sid) || {}).inserts || (this.spoor(sid).inserts = [])); };
        D.voegInsert = function (sid, id) { if (!I[id]) return; const l = this.inserts(sid); const p = {}; Object.entries(I[id].params).forEach(([k, pd]) => p[k] = typeof pd.standaard === 'object' ? JSON.parse(JSON.stringify(pd.standaard)) : pd.standaard); l.push({ id, p, aan: true }); this._bouwInserts(sid === null ? null : this.spoor(sid)); this.bewaar(); this.meld('mixer'); return l.length - 1; };
        D.wisInsert = function (sid, idx) { const l = this.inserts(sid); l.splice(idx, 1); this._bouwInserts(sid === null ? null : this.spoor(sid)); this.bewaar(); this.meld('mixer'); };
        D.zetInsert = function (sid, idx, wijzig) { const l = this.inserts(sid); const ins = l[idx]; if (!ins) return; const b = sid === null ? this._master() : this.bus(this.spoor(sid));
            if (wijzig.p) { Object.assign(ins.p, wijzig.p); const n = (b._keten || []).find(x => x.idx === idx); if (n) Object.entries(wijzig.p).forEach(([k, v]) => n.zet(k, v)); }
            if (wijzig.aan !== undefined && wijzig.aan !== ins.aan) { ins.aan = wijzig.aan; this._bouwInserts(sid === null ? null : this.spoor(sid)); }
            this.bewaar(); };
        D.insertKnoop = function (sid, idx) { const b = sid === null ? this._master() : this.bus(this.spoor(sid)); return (b._keten || []).find(x => x.idx === idx) || null; };
        D.schuifInsert = function (sid, idx, naar) { const l = this.inserts(sid); if (naar < 0 || naar >= l.length) return; const [x] = l.splice(idx, 1); l.splice(naar, 0, x); this._bouwInserts(sid === null ? null : this.spoor(sid)); this.bewaar(); this.meld('mixer'); };
        // de Vormers hangen achter de inserts: routeer en ontroutes zetten het eindpunt en bouwen de keten
        D.routeer = function (id, naar) { const sp = this.project.sporen.find(x => x.id === id); if (!sp) return false; const b = this.bus(sp); b._om = naar; this._bouwInserts(sp); return true; };
        D.ontroutes = function (id) { const b = this.bussen[id]; if (!b || !b._om) return; b._om = null; const sp = this.project.sporen.find(x => x.id === id); if (sp) this._bouwInserts(sp); };
        // een nieuwe bus of master: meteen de keten erbij
        const bus = D.bus; D.bus = function (s) { const had = this.bussen[s.id]; const b = bus.call(this, s); if (b !== had && (s.inserts || []).length) this._bouwInserts(s); return b; };
        const master = D._master; D._master = function () { const had = this._m; const m = master.call(this); if (m !== had && (this.project.uitInserts || []).length) this._bouwInserts(null); return m; };
        D.luister((wat) => { if (wat === 'project') { try { D._bouwInserts(null); D.project.sporen.forEach(s => { if (D.bussen[s.id]) D._bouwInserts(s); }); } catch (e) { console.warn('inserts', e); } } });
        return true;
    }
    (function wacht(n) { if (!koppel() && n < 400) setTimeout(() => wacht(n + 1), 50); })(0);
})();
