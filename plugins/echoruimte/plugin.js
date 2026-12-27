'use strict';
/* Echoruimte, naar Pauline Oliveros (1932 tot 2016).

   Oliveros bouwde vertraging uit twee bandrecorders en speelde samen met haar
   eigen echo. Deze plugin geeft je drie vertragingslussen van verschillende
   lengte. Wat je zingt, praat of speelt komt na een paar seconden terug, en de
   lussen draaien langzaam rond in de ruimte. Zo speel je met jezelf. Eigen
   uitwerking, geen nabouw van haar systeem.

   Motor: SWT.maakEchoMotor(host, uitgang). Scherm: de plugin hieronder. */
(function () {
    function motor(host, uitgang) {
        const c = host.ctx();
        const st = { lussen: [1.7, 3.9, 7.3], terug: 0.55, beweging: 0.4, kleur: 0.55, droog: 0.8, nat: 0.8, mic: false };
        const inn = c.createGain();
        const droog = c.createGain(); const uit = c.createGain(); uit.gain.value = 0.9;
        inn.connect(droog); droog.connect(uit); uit.connect(uitgang || host.uitgang());
        const an = c.createAnalyser(); an.fftSize = 1024; uit.connect(an);
        const lussen = st.lussen.map((sec, i) => {
            const d = c.createDelay(12); d.delayTime.value = sec;
            const t = c.createGain(); const f = c.createBiquadFilter(); f.type = 'lowpass';
            const nat = c.createGain(); const pan = c.createStereoPanner();
            const rond = c.createOscillator(); rond.frequency.value = 0.03 + i * 0.017; const rg = c.createGain(); rond.connect(rg); rg.connect(pan.pan); rond.start();
            const wiebel = c.createOscillator(); wiebel.frequency.value = 0.11 + i * 0.05; const wg = c.createGain(); wiebel.connect(wg); wg.connect(d.delayTime); wiebel.start();
            inn.connect(d); d.connect(f); f.connect(t); t.connect(d); f.connect(nat); nat.connect(pan); pan.connect(uit);
            return { d, t, f, nat, rg, wg, rond, wiebel, an: (() => { const a = c.createAnalyser(); a.fftSize = 512; f.connect(a); return a; })() };
        });
        // een zachte toon als bron, voor wie geen microfoon gebruikt (of met een keyboard via de plugin Midi)
        const toon = (n) => {
            const nu = c.currentTime; const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
            const g = c.createGain(); g.gain.setValueAtTime(0, nu); g.gain.linearRampToValueAtTime(0.35, nu + 0.02); g.gain.setTargetAtTime(0, nu + 0.25, 0.18);
            o.connect(g); g.connect(inn); o.start(nu); o.stop(nu + 1.5);
        };
        let stroom = null, bron = null, fout = '';
        async function zetMic(aan) {
            if (aan && !stroom) { try { stroom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); bron = c.createMediaStreamSource(stroom); bron.connect(inn); fout = ''; } catch (e) { fout = 'De microfoon mag niet of is er niet. Klik op het slotje links van het adres en sta de microfoon toe.'; } }
            else if (!aan && stroom) { try { bron.disconnect(); } catch (e) {} stroom.getTracks().forEach(t => t.stop()); stroom = null; }
            st.mic = !!stroom;
        }
        function zet() {
            const nu = c.currentTime;
            lussen.forEach((l, i) => {
                l.d.delayTime.setTargetAtTime(st.lussen[i], nu, 0.3);
                l.t.gain.setTargetAtTime(Math.min(0.92, st.terug), nu, 0.05);
                l.f.frequency.setTargetAtTime(500 + st.kleur * 7000, nu, 0.05);
                l.nat.gain.setTargetAtTime(st.nat * 0.6, nu, 0.05);
                l.rg.gain.setTargetAtTime(st.beweging * 0.9, nu, 0.1);
                l.wg.gain.setTargetAtTime(st.beweging * 0.004, nu, 0.1);
            });
            droog.gain.setTargetAtTime(st.mic ? 0 : st.droog, nu, 0.05);    // met de microfoon hoor je jezelf al: niet nog eens
        }
        zet();
        return {
            st, zet, an, lussen, inn, uit, toon,
            mic: async (aan) => { await zetMic(aan); zet(); return { aan: !!stroom, fout }; },
            noteOn(n) { toon(n); }, noteOff() {},
            allesUit() { lussen.forEach(l => { l.t.gain.setTargetAtTime(0, c.currentTime, 0.05); }); setTimeout(zet, 400); },
            vernietig() { zetMic(false); lussen.forEach(l => { try { l.rond.stop(); l.wiebel.stop(); } catch (e) {} }); setTimeout(() => { try { uit.disconnect(); } catch (e) {} }, 300); }
        };
    }
    SWT.maakEchoMotor = motor;

    SWT.registreer({
        id: 'echoruimte', naam: 'Echoruimte', knop: 'Echoruimte', pionier: 'Pauline Oliveros',
        uitleg: 'Drie vertragingslussen waarin je met je eigen echo speelt, naar Pauline Oliveros',
        open(host) {
            const m = motor(host);
            const k = host.kast({ id: 'echoruimte', model: 'Echoruimte', naar: 'Naar Pauline Oliveros (1932 tot 2016): vertraging uit twee bandrecorders, en samenspelen met je eigen echo', breedte: 1100 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);
            const vm = host.module(rooster, { id: 'beeld', naam: 'De lussen', breed: true, uitleg: 'Drie ringen, een per lus. Hoe groter de ring, hoe langer de lus; het licht is wat er nu terugkomt' });
            const cv = document.createElement('canvas'); cv.className = 'thereminveld'; cv.style.height = '240px'; vm.appendChild(cv);
            const r0 = host.rij(vm);
            const mic = host.schakel(r0, 'Microfoon', false, async (v, b) => { const r = await m.mic(v); b.classList.toggle('aan', r.aan); melding.textContent = r.fout || (r.aan ? 'Zing, praat of speel maar. Na een paar seconden antwoordt de ruimte.' : ''); }, 'Je eigen stem of instrument de lussen in. Gebruik een koptelefoon, anders zingt het rond');
            const tik = document.createElement('button'); tik.className = 'mini'; tik.textContent = 'Toon'; tik.title = 'Een korte toon de lussen in, om te horen hoe ze werken'; tik.onclick = () => m.toon(57 + [0, 3, 5, 7, 10][Math.floor(Math.random() * 5)]); r0.appendChild(tik);
            const melding = document.createElement('span'); melding.className = 'swtklein'; r0.appendChild(melding);
            // een geluid van je pads als ingang, en de uitkomst naar een pad (Anne, 11-11-2026: "hoe kan ik het naar een pad doen en een geluid als input?")
            const r0b = host.rij(vm, 'Pad');
            const padSel = document.createElement('select'); padSel.title = 'Een geluid van je pads de lussen in sturen';
            const vulPads = () => { padSel.innerHTML = ''; padSel.add(new Option('kies een pad ...', '')); pads.forEach((p, i) => { if (p.buffer) padSel.add(new Option((i + 1) + '. ' + (p.naam || 'pad ' + (i + 1)), i)); }); if (padSel.options.length === 1) padSel.add(new Option('(je pads zijn nog leeg)', '')); };
            vulPads(); padSel.onfocus = vulPads; r0b.appendChild(padSel);
            const speelPad = document.createElement('button'); speelPad.className = 'mini'; speelPad.textContent = 'Speel pad'; speelPad.title = 'Speelt het gekozen pad één keer door de lussen'; r0b.appendChild(speelPad);
            speelPad.onclick = () => { if (padSel.value === '') { melding.textContent = 'Kies eerst een pad.'; return; } const c = host.ctx(); const src = c.createBufferSource(); src.buffer = pads[+padSel.value].buffer; src.connect(m.inn); src.start(); melding.textContent = 'Het pad gaat de lussen in. Speel hem nog eens, of een ander pad, en luister wat er terugkomt.'; };
            let opname = null;
            const op = document.createElement('button'); op.className = 'mini'; op.textContent = '● Opnemen naar pad'; op.title = 'Neemt op wat uit de Echoruimte komt (stereo) en zet het op een leeg pad'; r0b.appendChild(op);
            op.onclick = () => {
                const c = host.ctx();
                if (opname) { const o = opname; opname = null; o.proc.disconnect(); o.stil.disconnect(); try { m.uit.disconnect(o.proc); } catch (e) {} op.textContent = '● Opnemen naar pad'; op.classList.remove('aan');
                    const n = o.L.reduce((a, x) => a + x.length, 0); if (n < 2000) { melding.textContent = 'Te kort om te bewaren.'; return; }
                    const b = c.createBuffer(2, n, c.sampleRate); let q = 0; o.L.forEach((x, k) => { b.copyToChannel(x, 0, q); b.copyToChannel(o.R[k], 1, q); q += x.length; });
                    const j = host.naarPad(b, 'Echoruimte', null); melding.textContent = 'De opname staat op pad ' + (j + 1) + '.'; return; }
                const proc = c.createScriptProcessor(4096, 2, 2); const L = [], R = [];
                proc.onaudioprocess = e => { if (opname) { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); } };
                const stil = c.createGain(); stil.gain.value = 0; m.uit.connect(proc); proc.connect(stil); stil.connect(c.destination);
                opname = { proc, stil, L, R }; op.textContent = '■ Stop, naar pad'; op.classList.add('aan'); melding.textContent = 'Opnemen. Zing, speel een pad of een toon; klik nog eens om te stoppen.';
            };
            const km = host.module(rooster, { id: 'lengtes', naam: 'Lengtes', uitleg: 'Hoe lang elke lus is, in seconden. Lengtes die niet in elkaar passen geven steeds nieuwe combinaties' });
            const r1 = host.rij(km);
            [0, 1, 2].forEach(i => host.knopje(r1, 'Lus ' + (i + 1), 0.2, 11, 0.1, m.st.lussen[i], v => { m.st.lussen[i] = v; m.zet(); }, ' s'));
            const am = host.module(rooster, { id: 'klank', naam: 'Klank', uitleg: 'Terug: hoe vaak een echo terugkomt. Beweging: hoe de lussen door de ruimte draaien en een beetje van toonhoogte wiebelen. Kleur: van dof naar helder' });
            const r2 = host.rij(am);
            [['terug', 'Terug', 0, 0.92], ['beweging', 'Beweging', 0, 1], ['kleur', 'Kleur', 0, 1], ['nat', 'Echo', 0, 1]].forEach(([s, l, a, b]) => host.knopje(r2, l, a, b, 0.01, m.st[s], v => { m.st[s] = v; m.zet(); }));
            const ver = host.module(rooster, { id: 'oliveros', naam: 'Pauline Oliveros' });
            ver.innerHTML += '<p class="stemuitleg">Oliveros speelde met de vertraging tussen twee bandrecorders en noemde haar manier van luisteren Deep Listening. Meer op <a href="pioniers/oliveros.html">haar pagina</a>.</p>';
            const g = cv.getContext('2d'); const buf = new Float32Array(512); let loop = null;
            const teken = () => { const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; if (cv.width !== Math.round(r.width * dpr)) { cv.width = r.width * dpr; cv.height = r.height * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); const W = r.width, H = r.height;
                g.fillStyle = 'rgba(32,24,15,.3)'; g.fillRect(0, 0, W, H);
                m.lussen.forEach((l, i) => { l.an.getFloatTimeDomainData(buf); let rms = 0; for (const x of buf) rms += x * x; rms = Math.sqrt(rms / buf.length); const rad = 30 + (m.st.lussen[i] / 11) * (H / 2 - 40); const t = performance.now() / 1000 / m.st.lussen[i]; const x = W / 2 + Math.cos(t * Math.PI * 2) * rad * 1.6, y = H / 2 + Math.sin(t * Math.PI * 2) * rad;
                    g.strokeStyle = 'rgba(255,214,140,' + (0.25 + Math.min(0.6, rms * 6)) + ')'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(W / 2, H / 2, rad * 1.6, rad, 0, 0, Math.PI * 2); g.stroke();
                    const gl = g.createRadialGradient(x, y, 1, x, y, 10 + rms * 120); gl.addColorStop(0, 'rgba(255,233,190,.9)'); gl.addColorStop(1, 'rgba(255,233,190,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 10 + rms * 120, 0, Math.PI * 2); g.fill(); });
                loop = requestAnimationFrame(teken); };
            loop = requestAnimationFrame(teken);
            const weg = host.sluitBij('echoruimte', k, () => { cancelAnimationFrame(loop); if (opname) op.onclick(); m.vernietig(); });
            return { noteOn: (n) => m.noteOn(n), noteOff: () => {}, allesUit: () => m.allesUit(), motor: m, speelPad: (i) => { padSel.value = String(i); speelPad.onclick(); }, opnemen: () => op.onclick(), sluit: weg };
        }
    });
})();
