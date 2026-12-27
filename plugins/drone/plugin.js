'use strict';
/* Drone, naar Éliane Radigue (1932 tot 2026).

   Radigue maakte muziek uit tonen die net naast elkaar liggen en heel langzaam
   veranderen. Deze plugin speelt vier tonen die bijna gelijk zijn: waar ze
   elkaar raken ontstaan zwevingen, trage golven in het geluid. Alles beweegt
   met de traagheid die je kiest, van seconden tot minuten. Eigen uitwerking.

   Motor: SWT.maakDroneMotor(host, uitgang). Scherm: de plugin hieronder. */
(function () {
    function motor(host, uitgang) {
        const c = host.ctx();
        const st = { toon: 36, zweving: 0.35, boventoon: 0.4, traag: 0.5, ruimte: 0.5, volume: 0.55, aan: false };
        const uit = c.createGain(); uit.gain.value = 0;
        const galm = host.galm(6); const gz = c.createGain(); uit.connect(gz); gz.connect(galm);
        const eind = c.createGain(); eind.gain.value = 0.9; uit.connect(eind); galm.connect(eind); eind.connect(uitgang || host.uitgang());
        const an = c.createAnalyser(); an.fftSize = 2048; eind.connect(an);
        // vier stemmen, elk met een eigen trage beweging in toonhoogte en klankkleur
        const stemmen = [0, 1, 2, 3].map(i => {
            const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine';
            const fil = c.createBiquadFilter(); fil.type = 'lowpass'; fil.Q.value = 6;
            const g = c.createGain(); g.gain.value = 0.25;
            const pan = c.createStereoPanner(); pan.pan.value = [-0.7, -0.25, 0.25, 0.7][i];
            const drift = c.createOscillator(); drift.frequency.value = 0.01; const dg = c.createGain(); drift.connect(dg); dg.connect(o.detune);
            const kleur = c.createOscillator(); kleur.frequency.value = 0.007; const kg = c.createGain(); kleur.connect(kg); kg.connect(fil.frequency);
            o.connect(fil); fil.connect(g); g.connect(pan); pan.connect(uit);
            [o, drift, kleur].forEach(x => x.start());
            return { o, fil, g, drift, dg, kleur, kg, i };
        });
        // terugkoppeling: een lange vertraging die het geluid laat rondzingen, zoals een band die zichzelf hoort
        const vt = c.createDelay(4); vt.delayTime.value = 2.7; const tg = c.createGain(); tg.gain.value = 0.45; const tf = c.createBiquadFilter(); tf.type = 'lowpass'; tf.frequency.value = 900;
        uit.connect(vt); vt.connect(tf); tf.connect(tg); tg.connect(vt); tf.connect(eind);
        function zet(snel) {
            const nu = c.currentTime; const f = 440 * Math.pow(2, (st.toon - 69) / 12); const tijd = snel ? 0.05 : 0.5 + st.traag * 6;
            const ratio = [1, 1, 2, 3];
            stemmen.forEach(s => {
                const cents = (s.i - 1.5) * st.zweving * 6;          // een paar cent naast elkaar: zwevingen
                s.o.frequency.setTargetAtTime(f * ratio[s.i], nu, tijd);
                s.o.detune.setTargetAtTime(cents, nu, tijd);
                s.g.gain.setTargetAtTime(s.i < 2 ? 0.28 : 0.18 * st.boventoon, nu, tijd);
                s.fil.frequency.setTargetAtTime(f * ratio[s.i] * (1.5 + st.boventoon * 6), nu, tijd);
                const per = 1 / (20 + st.traag * 220);                // een volle beweging duurt 20 seconden tot bijna 4 minuten
                s.drift.frequency.setTargetAtTime(per * (1 + s.i * 0.37), nu, 0.5); s.dg.gain.setTargetAtTime(3 + st.zweving * 10, nu, 0.5);
                s.kleur.frequency.setTargetAtTime(per * 0.6 * (1 + s.i * 0.21), nu, 0.5); s.kg.gain.setTargetAtTime(f * st.boventoon * 2, nu, 0.5);
            });
            gz.gain.setTargetAtTime(st.ruimte, nu, 0.2); tg.gain.setTargetAtTime(0.2 + st.ruimte * 0.45, nu, 0.2);
            uit.gain.setTargetAtTime(st.aan ? st.volume * 0.45 : 0, nu, st.aan ? 0.8 + st.traag * 3 : 1.2);
        }
        zet(true);
        return {
            st, zet, an, uit: eind,
            aan(v) { st.aan = v; zet(); },
            noteOn(n) { st.toon = n; st.aan = true; zet(); }, noteOff() {},
            allesUit() { st.aan = false; zet(); },
            vernietig() { st.aan = false; zet(true); setTimeout(() => { stemmen.forEach(s => [s.o, s.drift, s.kleur].forEach(x => { try { x.stop(); } catch (e) {} })); try { eind.disconnect(); } catch (e) {} }, 1500); }
        };
    }
    SWT.maakDroneMotor = motor;

    SWT.registreer({
        id: 'drone', naam: 'Drone', knop: 'Drone', pionier: 'Éliane Radigue',
        uitleg: 'Tonen die net naast elkaar liggen en heel langzaam bewegen, naar Éliane Radigue',
        open(host) {
            const m = motor(host);
            const k = host.kast({ id: 'drone', model: 'Drone', naar: 'Naar Éliane Radigue (1932 tot 2026): muziek uit tonen die net naast elkaar liggen, langzaam en adembenemend', breedte: 1100 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);
            const vm = host.module(rooster, { id: 'beeld', naam: 'De zwevingen', breed: true, uitleg: 'De lijn laat de trage golven zien die ontstaan waar de tonen elkaar raken' });
            const cv = document.createElement('canvas'); cv.className = 'thereminveld'; cv.style.height = '200px'; vm.appendChild(cv);
            const r0 = host.rij(vm);
            const aan = host.schakel(r0, 'Aan', false, v => m.aan(v), 'De drone laten aanzwellen, of laten wegsterven');
            const uitl = document.createElement('span'); uitl.className = 'swtklein'; uitl.textContent = 'Luister lang: de verandering zit in minuten, niet in seconden.'; r0.appendChild(uitl);
            const km = host.module(rooster, { id: 'knoppen', naam: 'Klank', uitleg: 'Zweving: hoe ver de tonen uit elkaar liggen, en dus hoe snel ze golven. Boventoon: hoeveel hogere tonen meeklinken. Traag: hoe lang een beweging duurt.' });
            const r1 = host.rij(km);
            [['zweving', 'Zweving'], ['boventoon', 'Boventoon'], ['traag', 'Traag'], ['ruimte', 'Ruimte'], ['volume', 'Volume']].forEach(([s, l]) => host.knopje(r1, l, 0, 1, 0.01, m.st[s], v => { m.st[s] = v; m.zet(); }));
            const tm = host.module(rooster, { id: 'toon', naam: 'Toon' });
            const r2 = host.rij(tm); host.knopje(r2, 'Grondtoon', 24, 60, 1, m.st.toon, v => { m.st.toon = v; m.zet(); }, '', 'Midi-noot van de laagste toon. Een keyboard via de plugin Midi zet hem ook');
            const ver = host.module(rooster, { id: 'radigue', naam: 'Éliane Radigue' });
            ver.innerHTML += '<p class="stemuitleg">Radigue werkte jarenlang met de ARP 2500 en met terugkoppeling van bandrecorders. Haar stukken duren vaak meer dan een uur. Meer op <a href="pioniers/radigue.html">haar pagina</a>.</p>';
            const g = cv.getContext('2d'); const buf = new Float32Array(2048); let loop = null; const spoor = [];
            const teken = () => { const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; if (cv.width !== Math.round(r.width * dpr)) { cv.width = r.width * dpr; cv.height = r.height * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); const W = r.width, H = r.height;
                m.an.getFloatTimeDomainData(buf); let rms = 0; for (const x of buf) rms += x * x; rms = Math.sqrt(rms / buf.length); spoor.push(rms); if (spoor.length > W) spoor.shift();
                g.fillStyle = '#20180f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9a93a'; g.lineWidth = 2; g.shadowColor = '#ffd27a'; g.shadowBlur = 8; g.beginPath(); spoor.forEach((v, x) => { const y = H - 10 - Math.min(1, v * 4) * (H - 20); if (x) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.shadowBlur = 0;
                loop = requestAnimationFrame(teken); };
            loop = requestAnimationFrame(teken);
            const weg = host.sluitBij('drone', k, () => { cancelAnimationFrame(loop); m.vernietig(); });
            return { uit: m.uit, noteOn: (n) => { m.noteOn(n); aan.classList.add('aan'); }, noteOff: () => {}, allesUit: () => { m.allesUit(); aan.classList.remove('aan'); }, motor: m, sluit: weg };
        }
    });
})();
