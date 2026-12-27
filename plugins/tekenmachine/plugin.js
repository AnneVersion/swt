'use strict';
/* Tekenmachine, naar het idee van Daphne Oram.

   Oram bedacht een machine waarin je muziek tekent: lijnen op filmstroken die
   langs lichtcellen schuiven. De ene strook zegt de toonhoogte, een andere het
   volume, weer een andere de klankkleur. Deze plugin werkt met hetzelfde idee:
   drie stroken, je tekent met de muis, een lichtstreep schuift erlangs en speelt
   wat er staat. Eigen uitwerking, geen nabouw van haar machine. */
SWT.registreer({
    id: 'tekenmachine', naam: 'Tekenmachine', knop: 'Tekenmachine', pionier: 'Daphne Oram',
    uitleg: 'Teken muziek op drie stroken, naar het idee van Daphne Oram: toonhoogte, volume en klankkleur',
    open(host) {
        const c = host.ctx();
        const N = 256;                           // punten per strook
        const st = {
            maten: 2, laag: 48, bereik: 24, raster: 'majeur', lus: true, loopt: false,
            toon: new Float32Array(N).fill(-1),      // -1 = niets getekend
            volume: new Float32Array(N).fill(0.7),
            kleur: new Float32Array(N).fill(0.3)
        };
        // een voorbeeldtekening, zodat er meteen iets klinkt
        for (let i = 0; i < N; i++) { const t = i / N; st.toon[i] = 0.35 + 0.25 * Math.sin(t * Math.PI * 4) + 0.1 * Math.sin(t * Math.PI * 14); st.volume[i] = (i % 32) < 26 ? 0.6 + 0.3 * Math.sin(t * Math.PI * 2) : 0; st.kleur[i] = 0.2 + 0.6 * t; }

        // geluid: een zaag en een sinus, gemengd door de kleurstrook, door een filter
        const zaag = c.createOscillator(); zaag.type = 'sawtooth'; const sin = c.createOscillator();
        const gz = c.createGain(), gs = c.createGain(); const fil = c.createBiquadFilter(); fil.type = 'lowpass'; fil.Q.value = 3;
        const vol = c.createGain(); vol.gain.value = 0; const uit = c.createGain(); uit.gain.value = 0.7;
        zaag.connect(gz); sin.connect(gs); gz.connect(fil); gs.connect(fil); fil.connect(vol); vol.connect(uit); uit.connect(host.uitgang());
        const galm = host.galm(2); const gg = c.createGain(); gg.gain.value = 0.25; vol.connect(gg); gg.connect(galm); galm.connect(uit);
        zaag.start(); sin.start();
        let transp = 0;

        const k = host.kast({ id: 'tekenmachine', model: 'Tekenmachine', naar: 'Naar het idee van Daphne Oram (1925–2003): getekende muziek op stroken, gelezen door licht', breedte: 1180 });
        const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);
        const m = host.module(rooster, { id: 'stroken', nr: '', naam: 'De stroken', breed: true, uitleg: 'Teken met ingedrukte muisknop. Boven: toonhoogte. Midden: volume. Onder: klankkleur, van zacht naar scherp. Rechtermuisknop gumt uit op de toonstrook.' });
        const stroken = {};
        [['toon', 'Toonhoogte', 150], ['volume', 'Volume', 70], ['kleur', 'Klankkleur', 70]].forEach(([id, naam, h]) => {
            const r = document.createElement('div'); r.className = 'tmstrook';
            const lab = document.createElement('b'); lab.textContent = naam; r.appendChild(lab);
            const cv = document.createElement('canvas'); cv.style.height = h + 'px'; cv.dataset.id = id; r.appendChild(cv); m.appendChild(r); stroken[id] = cv;
        });
        const r1 = host.rij(m);
        const speelKnop = host.schakel(r1, '▶ Laat lopen', false, v => { v ? start() : stop(); }, 'De lichtstreep schuift over de stroken en speelt wat er getekend staat, op het tempo van de studio');
        host.schakel(r1, 'Herhalen', true, v => { st.lus = v; });
        host.keuze(r1, [['1', '1 maat'], ['2', '2 maten'], ['4', '4 maten'], ['8', '8 maten']], st.maten, v => { st.maten = +v; }, 'Hoe lang de stroken duren');
        host.keuze(r1, [['vrij', 'vrije toonhoogte'], ['chrom', 'halve tonen'], ['majeur', 'toonladder'], ['penta', 'pentatoniek']], st.raster, v => { st.raster = v; tekenAlles(); }, 'Vrij is zoals Oram tekende: elke hoogte mag. De andere trekken naar noten');
        host.keuze(r1, [['36', 'laag'], ['48', 'midden'], ['60', 'hoog']], st.laag, v => { st.laag = +v; tekenAlles(); }, 'Het octaaf van de toonstrook');
        const wis = document.createElement('button'); wis.className = 'mini'; wis.textContent = 'Toonstrook leeg'; wis.onclick = () => { st.toon.fill(-1); tekenAlles(); }; r1.appendChild(wis);
        const naarPad = document.createElement('button'); naarPad.className = 'mini'; naarPad.textContent = 'Naar pad'; naarPad.title = 'Rekent de tekening door en zet het geluid op het eerste lege pad'; r1.appendChild(naarPad);
        const vm = host.module(rooster, { id: 'oram', nr: '', naam: 'Daphne Oram', breed: true });
        vm.innerHTML += '<p class="stemuitleg">Daphne Oram richtte in 1958 mee de BBC Radiophonic Workshop op en vertrok een jaar later om haar eigen studio te beginnen. Daar bouwde zij een machine waarin je klank tekent op filmstroken. Meer over haar op <a href="pioniers/oram.html">haar pagina</a>.</p>';
        const voet = document.createElement('div'); voet.className = 'plaatvoet';
        voet.innerHTML = '<span class="uitleg">Met een midi-keyboard transponeer je de tekening: C4 is zoals getekend, elke toets hoger of lager schuift alles mee.</span>';
        k.plaat.appendChild(voet);

        const LADDERS = { chrom: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], majeur: [0, 2, 4, 5, 7, 9, 11], penta: [0, 2, 4, 7, 9] };
        const naarNoot = (v) => { let n = st.laag + v * st.bereik; if (st.raster !== 'vrij') { const lad = LADDERS[st.raster]; let best = Math.round(n); for (let d = 0; d < 12; d++) { if (lad.includes(((Math.round(n) + d) % 12 + 12) % 12)) { best = Math.round(n) + d; break; } if (lad.includes(((Math.round(n) - d) % 12 + 12) % 12)) { best = Math.round(n) - d; break; } } n = best; } return n; };

        let kop = -1;
        function tekenStrook(id) {
            const cv = stroken[id]; const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
            cv.width = Math.max(10, r.width * dpr); cv.height = Math.max(10, r.height * dpr); const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
            const W = r.width, H = r.height;
            // de filmstrook: donker, met perforatie
            g.fillStyle = '#16120d'; g.fillRect(0, 0, W, H);
            g.fillStyle = '#2a231a'; for (let x = 4; x < W; x += 14) { g.fillRect(x, 2, 7, 4); g.fillRect(x, H - 6, 7, 4); }
            const maat = W / st.maten; g.strokeStyle = 'rgba(255,230,180,.15)'; for (let i = 1; i < st.maten * 4; i++) { g.beginPath(); g.moveTo(i * maat / 4 + 0.5, 8); g.lineTo(i * maat / 4 + 0.5, H - 8); g.stroke(); }
            if (id === 'toon') { g.fillStyle = 'rgba(255,230,180,.35)'; g.font = '10px "Segoe UI", Helvetica, Arial'; for (let o = 0; o <= st.bereik; o += 12) { const y = H - 8 - o / st.bereik * (H - 16); g.fillText(host.nootNaam(st.laag + o), 4, y - 2); g.fillRect(0, y, W, 0.5); } }
            const d = st[id]; g.strokeStyle = id === 'toon' ? '#ffd27a' : id === 'volume' ? '#9fe0b5' : '#9fc4ff'; g.lineWidth = 2.5; g.lineCap = 'round';
            g.save(); g.shadowColor = g.strokeStyle; g.shadowBlur = 8; g.beginPath(); let bezig = false;
            for (let i = 0; i < N; i++) { const v = d[i]; const x = (i + 0.5) / N * W; if (v < 0) { bezig = false; continue; } const y = H - 8 - v * (H - 16); if (!bezig) { g.moveTo(x, y); bezig = true; } else g.lineTo(x, y); }
            g.stroke(); g.restore();
            if (kop >= 0) { const x = kop * W; const lg = g.createLinearGradient(x - 14, 0, x + 14, 0); lg.addColorStop(0, 'rgba(255,240,200,0)'); lg.addColorStop(0.5, 'rgba(255,240,200,.5)'); lg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = lg; g.fillRect(x - 14, 0, 28, H); }
        }
        function tekenAlles() { Object.keys(stroken).forEach(tekenStrook); }
        // tekenen met de muis, met interpolatie zodat snelle bewegingen geen gaten geven
        Object.entries(stroken).forEach(([id, cv]) => {
            let vorige = null, gum = false;
            const zet = (e) => {
                const r = cv.getBoundingClientRect(); const i = Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N))); const v = Math.max(0, Math.min(1, 1 - (e.clientY - r.top - 8) / (r.height - 16)));
                const van = vorige === null ? i : vorige.i, vv = vorige === null ? v : vorige.v;
                const a = Math.min(van, i), b = Math.max(van, i);
                for (let j = a; j <= b; j++) { const t = b === a ? 1 : (j - van) / (i - van || 1); st[id][j] = gum && id === 'toon' ? -1 : vv + (v - vv) * Math.max(0, Math.min(1, t)); }
                vorige = { i, v }; tekenStrook(id);
            };
            cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); gum = e.button === 2; vorige = null; zet(e); });
            cv.addEventListener('pointermove', e => { if (e.buttons) zet(e); });
            cv.addEventListener('pointerup', () => { vorige = null; });
            cv.addEventListener('contextmenu', e => e.preventDefault());
        });

        // afspelen: een lus die vooruit inplant
        let timer = null, start0 = 0, loopRaf = null;
        const duur = () => host.slagDuur() * 4 * st.maten;
        const waarde = (id, p) => st[id][Math.min(N - 1, Math.max(0, Math.floor(p * N)))];
        function plan() {
            const nu = c.currentTime; const D = duur();
            for (let t = Math.max(nu, plan.tot || nu); t < nu + 0.12; t += 0.01) {
                let p = (t - start0) / D;
                if (p >= 1) { if (!st.lus) { stop(); speelKnop.classList.remove('aan'); return; } start0 += D; p -= 1; }
                const tv = waarde('toon', p), vv = waarde('volume', p), kv = waarde('kleur', p);
                if (tv < 0) vol.gain.setTargetAtTime(0, t, 0.01);
                else {
                    const f = 440 * Math.pow(2, (naarNoot(tv) + transp - 69) / 12);
                    zaag.frequency.setTargetAtTime(f, t, 0.008); sin.frequency.setTargetAtTime(f, t, 0.008);
                    vol.gain.setTargetAtTime(vv * 0.4, t, 0.01);
                }
                gz.gain.setTargetAtTime(kv, t, 0.02); gs.gain.setTargetAtTime(1 - kv, t, 0.02); fil.frequency.setTargetAtTime(300 + kv * 7000, t, 0.02);
                plan.tot = t + 0.01;
            }
        }
        function start() { host.klok(); st.loopt = true; start0 = host.volgendeTel(c.currentTime + 0.03, host.slagDuur()); plan.tot = start0; timer = setInterval(plan, 25); const beeld = () => { if (!st.loopt) return; const p = (c.currentTime - start0) / duur(); kop = p < 0 ? -1 : p % 1; tekenAlles(); loopRaf = requestAnimationFrame(beeld); }; loopRaf = requestAnimationFrame(beeld); }
        function stop() { st.loopt = false; clearInterval(timer); timer = null; cancelAnimationFrame(loopRaf); vol.gain.setTargetAtTime(0, c.currentTime, 0.02); kop = -1; tekenAlles(); }

        // naar pad: dezelfde tekening offline doorrekenen
        naarPad.onclick = async () => {
            const D = duur(), sr = c.sampleRate; const off = new OfflineAudioContext(1, Math.ceil(sr * (D + 0.3)), sr);
            const z = off.createOscillator(); z.type = 'sawtooth'; const s = off.createOscillator(); const a = off.createGain(), b = off.createGain(); const f = off.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; const v = off.createGain(); v.gain.value = 0;
            z.connect(a); s.connect(b); a.connect(f); b.connect(f); f.connect(v); v.connect(off.destination);
            for (let t = 0; t < D; t += 0.01) { const p = t / D; const tv = waarde('toon', p), vv = waarde('volume', p), kv = waarde('kleur', p); if (tv < 0) v.gain.setTargetAtTime(0, t, 0.01); else { const fr = 440 * Math.pow(2, (naarNoot(tv) - 69) / 12); z.frequency.setTargetAtTime(fr, t, 0.008); s.frequency.setTargetAtTime(fr, t, 0.008); v.gain.setTargetAtTime(vv * 0.5, t, 0.01); } a.gain.setTargetAtTime(kv, t, 0.02); b.gain.setTargetAtTime(1 - kv, t, 0.02); f.frequency.setTargetAtTime(300 + kv * 7000, t, 0.02); }
            v.gain.setTargetAtTime(0, D, 0.05); z.start(); s.start();
            const buf = await off.startRendering(); const j = host.naarPad(buf, 'Tekening', null); host.hint('De tekening staat op pad ' + (j + 1) + '.');
        };

        const rs = () => tekenAlles(); window.addEventListener('resize', rs); setTimeout(tekenAlles, 30);
        const weg = host.sluitBij('tekenmachine', k, () => { stop(); window.removeEventListener('resize', rs); setTimeout(() => { try { zaag.stop(); sin.stop(); uit.disconnect(); } catch (e) {} }, 300); });
        const vast = new Set();
        return {
            uit,
            noteOn(n) { vast.add(n); transp = n - 60; if (!st.loopt) { speelKnop.classList.add('aan'); start(); } },
            noteOff(n) { vast.delete(n); },
            allesUit() { vast.clear(); },
            st, start, stop, sluit: weg
        };
    }
});
