'use strict';
/* Kringen, naar Bebe Barron (1925 tot 2008).

   Bebe en Louis Barron maakten met zelfgebouwde circuits de muziek voor de film
   Forbidden Planet (1956), de eerste volledig elektronische filmmuziek. Deze
   plugin werkt met hetzelfde idee: drie kringen die zichzelf laten trillen
   (terugkoppeling door een vervormer), en die elkaar beïnvloeden. Draai je de
   spanning op, dan raken ze uit evenwicht. Eigen uitwerking, geen nabouw.

   Motor: SWT.maakKringenMotor(host, uitgang). Scherm: de plugin hieronder. */
(function () {
    function motor(host, uitgang) {
        const c = host.ctx();
        const st = { spanning: 0.45, terug: 0.6, onrust: 0.3, demping: 0.5, galm: 0.35, volume: 0.6, toon: 48, aan: false };
        const uit = c.createGain(); uit.gain.value = 0;
        const galm = host.galm(3); const gz = c.createGain(); uit.connect(gz); gz.connect(galm);
        const eind = c.createGain(); eind.gain.value = 0.8; uit.connect(eind); galm.connect(eind); eind.connect(uitgang || host.uitgang());
        const an = c.createAnalyser(); an.fftSize = 1024; eind.connect(an);
        const kromme = (k) => { const n = 1024, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cu[i] = Math.tanh(x * k) * 0.9 + 0.1 * Math.sin(x * k * 3); } return cu; };
        // een kring: oscillator -> vervormer -> vertraging met terugkoppeling -> filter
        const kringen = [1, 1.5, 2.37].map((verh, i) => {
            const o = c.createOscillator(); o.type = ['sine', 'triangle', 'square'][i];
            const ws = c.createWaveShaper(); const vt = c.createDelay(0.1); vt.delayTime.value = 0.004 + i * 0.003;
            const terug = c.createGain(); const fil = c.createBiquadFilter(); fil.type = 'bandpass'; fil.Q.value = 3;
            const g = c.createGain(); g.gain.value = 0.33; const pan = c.createStereoPanner(); pan.pan.value = [-0.6, 0, 0.6][i];
            o.connect(ws); ws.connect(vt); vt.connect(terug); terug.connect(ws); vt.connect(fil); fil.connect(g); g.connect(pan); pan.connect(uit);
            o.start(); return { o, ws, vt, terug, fil, verh };
        });
        // onrust: elke kring moduleert de toonhoogte van de volgende
        const mod = kringen.map((k, i) => { const m = c.createGain(); kringen[i].fil.connect(m); m.connect(kringen[(i + 1) % 3].o.frequency); return m; });
        const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lfo.connect(lg); kringen.forEach(k => lg.connect(k.vt.delayTime)); lfo.start(); lg.gain.value = 0.002;
        function zet() {
            const nu = c.currentTime; const f = 440 * Math.pow(2, (st.toon - 69) / 12);
            kringen.forEach((k, i) => {
                k.o.frequency.setTargetAtTime(f * k.verh, nu, 0.08);
                k.ws.curve = kromme(1 + st.spanning * 14);
                k.terug.gain.setTargetAtTime(Math.min(0.97, st.terug * 0.97), nu, 0.05);
                k.fil.frequency.setTargetAtTime(f * k.verh * (1.5 + (1 - st.demping) * 8), nu, 0.08);
            });
            mod.forEach(m => m.gain.setTargetAtTime(st.onrust * f * 0.8, nu, 0.1));
            gz.gain.setTargetAtTime(st.galm, nu, 0.05);
            uit.gain.setTargetAtTime(st.aan ? st.volume * 0.5 : 0, nu, st.aan ? 0.04 : 0.4);
        }
        zet();
        return {
            st, zet, an, uit: eind,
            aan(v) { st.aan = v; zet(); },
            // een stoot: de spanning schiet even omhoog en zakt terug, zoals een circuit dat overbelast raakt
            stoot() { const oud = st.spanning; st.spanning = Math.min(1, oud + 0.45); st.aan = true; zet(); setTimeout(() => { st.spanning = oud; zet(); }, 700); },
            noteOn(n) { st.toon = n; st.aan = true; zet(); }, noteOff() { },
            allesUit() { st.aan = false; zet(); },
            vernietig() { st.aan = false; zet(); setTimeout(() => { kringen.forEach(k => { try { k.o.stop(); } catch (e) {} }); try { lfo.stop(); eind.disconnect(); } catch (e) {} }, 900); }
        };
    }
    SWT.maakKringenMotor = motor;

    SWT.registreer({
        id: 'kringen', naam: 'Kringen', knop: 'Kringen', pionier: 'Bebe Barron',
        uitleg: 'Drie circuits die zichzelf laten trillen en elkaar storen, naar Bebe Barron',
        open(host) {
            const m = motor(host);
            const k = host.kast({ id: 'kringen', model: 'Kringen', naar: 'Naar Bebe Barron (1925 tot 2008): zelfgebouwde circuits voor Forbidden Planet (1956), de eerste volledig elektronische filmmuziek', breedte: 1100 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);
            const vm = host.module(rooster, { id: 'beeld', naam: 'De kringen', breed: true, uitleg: 'Drie kringen. Elk geeft zijn geluid terug aan zichzelf, en duwt aan de volgende' });
            const cv = document.createElement('canvas'); cv.className = 'thereminveld'; cv.style.height = '220px'; vm.appendChild(cv);
            const r0 = host.rij(vm);
            const aan = host.schakel(r0, 'Aan', false, v => m.aan(v), 'De kringen laten klinken');
            const stoot = document.createElement('button'); stoot.className = 'mini'; stoot.textContent = 'Stoot'; stoot.title = 'Even te veel spanning: de kringen schieten uit en komen terug'; stoot.onclick = () => { m.stoot(); aan.classList.add('aan'); }; r0.appendChild(stoot);
            const km = host.module(rooster, { id: 'knoppen', naam: 'Spanning', uitleg: 'Spanning en terugkoppeling maken de kringen wilder. Onrust laat ze elkaars toon verschuiven. Demping maakt ze donkerder.' });
            const r1 = host.rij(km);
            [['spanning', 'Spanning'], ['terug', 'Terug'], ['onrust', 'Onrust'], ['demping', 'Demping'], ['galm', 'Galm'], ['volume', 'Volume']].forEach(([s, l]) => host.knopje(r1, l, 0, 1, 0.01, m.st[s], v => { m.st[s] = v; m.zet(); }));
            const tm = host.module(rooster, { id: 'toon', naam: 'Toon' });
            const r2 = host.rij(tm); host.knopje(r2, 'Grondtoon', 24, 72, 1, m.st.toon, v => { m.st.toon = v; m.zet(); }, '', 'Midi-noot van de eerste kring. Een keyboard via de plugin Midi zet hem ook');
            const ver = host.module(rooster, { id: 'barron', naam: 'Bebe Barron' });
            ver.innerHTML += '<p class="stemuitleg">Bebe en Louis Barron bouwden hun eigen circuits en lieten die klinken tot ze het begaven. Daaruit maakten zij de muziek voor Forbidden Planet. Meer op <a href="pioniers/barron.html">haar pagina</a>.</p>';
            const g = cv.getContext('2d'); const buf = new Float32Array(1024); let loop = null;
            const teken = () => { const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; if (cv.width !== Math.round(r.width * dpr)) { cv.width = r.width * dpr; cv.height = r.height * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); const W = r.width, H = r.height; g.fillStyle = 'rgba(32,24,15,.35)'; g.fillRect(0, 0, W, H); m.an.getFloatTimeDomainData(buf); g.save(); g.translate(W / 2, H / 2); g.strokeStyle = '#ffd27a'; g.shadowColor = '#ffd27a'; g.shadowBlur = 10; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 512; i++) { const a = buf[i] * H * 0.9, b = buf[i + 7] * H * 0.9; if (i) g.lineTo(a * 1.4, b); else g.moveTo(a * 1.4, b); } g.stroke(); g.restore(); loop = requestAnimationFrame(teken); };
            loop = requestAnimationFrame(teken);
            const weg = host.sluitBij('kringen', k, () => { cancelAnimationFrame(loop); m.vernietig(); });
            return { uit: m.uit, noteOn: (n) => { m.noteOn(n); aan.classList.add('aan'); }, noteOff: () => {}, allesUit: () => { m.allesUit(); aan.classList.remove('aan'); }, motor: m, sluit: weg };
        }
    });
})();
