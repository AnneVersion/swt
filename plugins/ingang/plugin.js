'use strict';
/* Ingang: je gitaar, je synth (microKORG) of een microfoon de studio in, via de geluidskaart.

   Kies de ingang (bijvoorbeeld de MiniFuse, ingang 1 met INST voor de gitaar, 3+4 voor de
   microKORG), een voorinstelling (gitaar schoon, gitaar crunch, gitaar lead, synth, microfoon),
   en speel. Keten: ingang -> gain -> noise gate -> compressor -> versterker (vervorming en
   cabinet, voor de gitaar) -> toon -> chorus -> echo -> galm -> uitgang. Een stemapparaat
   luistert naar de ingang. Opnemen naar pad legt vast wat je speelt, met de effecten.
   Monitor aan betekent: je hoort jezelf via de speakers; gebruik een koptelefoon tegen rondzingen. */
(function () {
    const PRESETS = [
        { id: 'gitaar_schoon', naam: 'Gitaar schoon', kanaal: 'L', zet: { gate: -50, comp: 0.4, drive: 0.06, cab: 1, toon: 0.6, chorus: 0, echo: 0, galm: 0.2 } },
        { id: 'gitaar_crunch', naam: 'Gitaar crunch', kanaal: 'L', zet: { gate: -45, comp: 0.2, drive: 0.35, cab: 1, toon: 0.55, chorus: 0, echo: 0, galm: 0.15 } },
        { id: 'gitaar_lead', naam: 'Gitaar lead', kanaal: 'L', zet: { gate: -42, comp: 0.5, drive: 0.7, cab: 1, toon: 0.6, chorus: 0, echo: 0.25, galm: 0.25 } },
        { id: 'gitaar_ambient', naam: 'Gitaar ambient', kanaal: 'L', zet: { gate: -50, comp: 0.3, drive: 0.1, cab: 1, toon: 0.7, chorus: 0.5, echo: 0.45, galm: 0.55 } },
        { id: 'synth', naam: 'Synth (microKORG)', kanaal: 'LR', zet: { gate: -60, comp: 0.2, drive: 0, cab: 0, toon: 0.5, chorus: 0, echo: 0.1, galm: 0.2 } },
        { id: 'microfoon', naam: 'Microfoon', kanaal: 'L', zet: { gate: -48, comp: 0.4, drive: 0, cab: 0, toon: 0.5, chorus: 0, echo: 0, galm: 0.25 } }
    ];
    const SNAREN = [40, 45, 50, 55, 59, 64];
    function driveCurve(a) { const n = 2048, k = new Float32Array(n), g = 1 + a * 40; for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; const t = Math.tanh(g * x * 0.5); k[i] = t + 0.12 * t * t; } return k; }
    function cabinetIR(c) { const rate = c.sampleRate, len = Math.floor(rate * 0.045), ir = c.createBuffer(1, len, rate), d = ir.getChannelData(0); const alpha = 1 - Math.exp(-2 * Math.PI * 3800 / rate); let lp = 0, lp2 = 0; const taps = [[0, 1], [0.0007, 0.35], [0.0019, -0.2], [0.0031, 0.12]]; for (let i = 0; i < len; i++) { let x = 0; for (const [t, g] of taps) if (i === Math.floor(t * rate)) x += g; x += (Math.random() * 2 - 1) * 0.04 * Math.pow(1 - i / len, 6); lp += (x - lp) * alpha; lp2 += (lp - lp2) * alpha; d[i] = lp2 * (1 - i / len); } return ir; }
    function toonhoogte(buf, sr) {   // autocorrelatie, voor het stemapparaat
        const n = buf.length; let rms = 0; for (let i = 0; i < n; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / n); if (rms < 0.01) return -1;
        let best = -1, bestR = 0; const maxLag = Math.floor(sr / 60), minLag = Math.floor(sr / 1200);
        for (let lag = minLag; lag < maxLag; lag++) { let acf = 0, m = 0; for (let i = 0; i < n - lag; i++) { acf += buf[i] * buf[i + lag]; m += buf[i] * buf[i] + buf[i + lag] * buf[i + lag]; } const r = m ? 2 * acf / m : 0; if (r > bestR) { bestR = r; best = lag; } if (bestR > 0.9 && r < bestR - 0.1) break; }
        return bestR > 0.6 && best > 0 ? sr / best : -1;
    }

    SWT.registreer({
        id: 'ingang', naam: 'Ingang', knop: 'Ingang', groep: 'Aansluiten',
        uitleg: 'Je gitaar, je synth (microKORG) of een microfoon de studio in via de geluidskaart: versterker, effecten, stemapparaat en opnemen naar een pad',
        open(host) {
            const c = host.ctx();
            const st = { apparaat: '', kanaal: 'L', preset: 'gitaar_schoon', gain: 1, gate: -50, comp: 0.4, drive: 0.06, cab: 1, toon: 0.6, chorus: 0, echo: 0, galm: 0.2, volume: 0.9, monitor: true, stemming: 'standaard' };
            try { Object.assign(st, JSON.parse(localStorage.getItem('swt-ingang') || '{}')); } catch (e) {}
            const bewaar = () => { try { localStorage.setItem('swt-ingang', JSON.stringify(st)); } catch (e) {} };

            // ---- de keten
            const inn = c.createGain(); inn.gain.value = st.gain;
            const gateG = c.createGain(); const gateAn = c.createAnalyser(); gateAn.fftSize = 512; const gateBuf = new Float32Array(512);
            const comp = c.createDynamicsCompressor(); comp.knee.value = 6; comp.attack.value = 0.01; comp.release.value = 0.2;
            const pre = c.createGain(), ws = c.createWaveShaper(), post = c.createGain(); ws.oversample = '4x';
            const cab = c.createConvolver(); cab.buffer = cabinetIR(c); const cabG = c.createGain(), droogG = c.createGain();
            const toon = c.createBiquadFilter(); toon.type = 'lowpass'; toon.Q.value = 0.5;
            const chIn = c.createGain(), chD = c.createDelay(0.1), chLfo = c.createOscillator(), chLfoG = c.createGain(), chWet = c.createGain(); chD.delayTime.value = 0.02; chLfo.frequency.value = 0.8; chLfo.connect(chLfoG); chLfoG.connect(chD.delayTime); chLfo.start(); chLfoG.gain.value = 0.004;
            const echoD = c.createDelay(2), echoFb = c.createGain(), echoLp = c.createBiquadFilter(), echoWet = c.createGain(); echoLp.type = 'lowpass'; echoLp.frequency.value = 3500; echoD.delayTime.value = host.slagDuur() * 0.75;
            const galm = host.galm(2.2), galmG = c.createGain();
            const uit = c.createGain(); uit.gain.value = st.volume; const monitorG = c.createGain(); monitorG.gain.value = st.monitor ? 1 : 0;
            const an = c.createAnalyser(); an.fftSize = 2048; const anBuf = new Float32Array(2048);
            inn.connect(gateAn); inn.connect(gateG); gateG.connect(comp); comp.connect(pre); pre.connect(ws); ws.connect(post); post.connect(cab); cab.connect(cabG); cabG.connect(toon); post.connect(droogG); droogG.connect(toon);
            toon.connect(chIn); chIn.connect(uit); chIn.connect(chD); chD.connect(chWet); chWet.connect(uit);
            toon.connect(echoD); echoD.connect(echoLp); echoLp.connect(echoFb); echoFb.connect(echoD); echoLp.connect(echoWet); echoWet.connect(uit);
            toon.connect(galmG); galmG.connect(galm); galm.connect(uit);
            uit.connect(an); uit.connect(monitorG); monitorG.connect(host.uitgang());
            let open = false; const gateTimer = setInterval(() => { gateAn.getFloatTimeDomainData(gateBuf); let s = 0; for (let i = 0; i < 512; i++) s += gateBuf[i] * gateBuf[i]; const db = 20 * Math.log10(Math.sqrt(s / 512) + 1e-9); const wil = db > st.gate || (open && db > st.gate - 6); if (wil !== open) { open = wil; gateG.gain.setTargetAtTime(open ? 1 : 0, c.currentTime, open ? 0.004 : 0.04); } }, 15);
            function zet() {
                const nu = c.currentTime;
                comp.threshold.value = -10 - st.comp * 30; comp.ratio.value = 1 + st.comp * 8;
                pre.gain.value = 1 + st.drive * 6; ws.curve = driveCurve(st.drive); post.gain.value = (st.cab ? 2.2 : 0.7) / (1 + st.drive * 2);
                cabG.gain.value = st.cab ? 1 : 0; droogG.gain.value = st.cab ? 0 : 1;
                toon.frequency.value = 800 + st.toon * 9000;
                chWet.gain.setTargetAtTime(st.chorus * 0.8, nu, 0.05);
                echoD.delayTime.setTargetAtTime(host.slagDuur() * 0.75, nu, 0.05); echoFb.gain.value = 0.25 + st.echo * 0.45; echoWet.gain.setTargetAtTime(st.echo, nu, 0.05);
                galmG.gain.setTargetAtTime(st.galm, nu, 0.05);
                inn.gain.setTargetAtTime(st.gain, nu, 0.02); uit.gain.setTargetAtTime(st.volume, nu, 0.02); monitorG.gain.setTargetAtTime(st.monitor ? 1 : 0, nu, 0.02);
            }
            zet();

            // ---- de ingang (getUserMedia)
            let stroom = null, bron = null, split = null, merge = null, apparaten = [];
            async function lijstApparaten() { try { const alle = await navigator.mediaDevices.enumerateDevices(); apparaten = alle.filter(d => d.kind === 'audioinput'); } catch (e) { apparaten = []; } vulApparaten(); }
            async function verbind() {
                ontkoppel();
                try {
                    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } };
                    if (st.apparaat) audio.deviceId = { exact: st.apparaat };
                    stroom = await navigator.mediaDevices.getUserMedia({ audio });
                } catch (e) { status.className = 'swtstatus fout'; status.textContent = 'De ingang mag niet of is er niet: ' + e.message + '. Klik op het slotje links van het adres en sta de microfoon (de geluidskaart) toe.'; vulKnoppen(); return false; }
                await lijstApparaten();
                const spoor = stroom.getAudioTracks()[0]; const inst = spoor.getSettings ? spoor.getSettings() : {}; const nk = inst.channelCount || 2;
                bron = c.createMediaStreamSource(stroom);
                if (st.kanaal !== 'LR' && nk >= 2) { split = c.createChannelSplitter(2); merge = c.createChannelMerger(2); const idx = st.kanaal === 'R' ? 1 : 0; bron.connect(split); split.connect(merge, idx, 0); split.connect(merge, idx, 1); merge.connect(inn); } else bron.connect(inn);
                status.className = 'swtstatus goed'; status.textContent = 'Verbonden: ' + (spoor.label || 'ingang') + ' (' + nk + ' kanalen, ' + Math.round((c.baseLatency || 0) * 1000 + (c.outputLatency || 0) * 1000) + ' ms). ' + (st.monitor ? 'Je hoort jezelf; gebruik een koptelefoon.' : 'Monitor staat uit.');
                vulKnoppen(); try { lampenBij(); } catch (e) {} return true;
            }
            function ontkoppel() { [bron, split, merge].forEach(n => { try { n && n.disconnect(); } catch (e) {} }); if (stroom) stroom.getTracks().forEach(t => t.stop()); stroom = bron = split = merge = null; vulKnoppen(); try { lampenBij(); } catch (e) {} }

            // ---- scherm
            const k = host.kast({ id: 'ingang', model: 'Ingang', naar: 'Je gitaar, synth of microfoon de studio in via de geluidskaart', breedte: 1120 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster ingrooster'; k.plaat.appendChild(rooster);
            const am = host.module(rooster, { id: 'aansl', nr: '1', naam: 'Aansluiting', uitleg: 'Op de MiniFuse: gitaar op ingang 1 met INST ingedrukt (kanaal 1), microKORG op 3 en 4 (stereo). Zet de gain op de interface zo dat de meter geel blijft.' });
            // Verbind alles: een klik voor de hele opstelling (Anne, 11-11-2026: "heel makkelijk je laptop aansluit en swt kan starten en muziek kunt maken")
            const r0 = host.rij(am);
            const allesK = document.createElement('button'); allesK.className = 'mini spgroot'; allesK.textContent = 'Verbind alles'; allesK.title = 'Zet midi aan (microKORG via de geluidskaart), zoekt de geluidskaart als ingang en zet de gitaar klaar. De OpenTheremin verbind je in de Theremin-plugin (usb-c).'; r0.appendChild(allesK);
            const lampen = document.createElement('div'); lampen.className = 'inglampen'; am.appendChild(lampen);
            const LAMPEN = [['kaart', 'Geluidskaart'], ['midi', 'Midi (microKORG)'], ['gitaar', 'Ingang (gitaar of synth)'], ['theremin', 'OpenTheremin (usb-c)']];
            const lampEl = {}; LAMPEN.forEach(([id, naam]) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.className = 'inglamp'; sp.appendChild(i); sp.appendChild(document.createTextNode(naam)); lampen.appendChild(sp); lampEl[id] = i; });
            function lampenBij() {
                const kaart = apparaten.find(d => /minifuse|scarlett|focusrite|audio|usb/i.test(d.label || ''));
                lampEl.kaart.className = 'inglamp' + (kaart ? ' aan' : (apparaten.length ? ' half' : ''));
                const M = SWT.midi; lampEl.midi.className = 'inglamp' + (M.toegang && M.ingangen().length ? ' aan' : (M.toegang ? ' half' : ''));
                lampEl.gitaar.className = 'inglamp' + (stroom ? ' aan' : '');
                lampEl.theremin.className = 'inglamp' + (M.serieel && M.serieel.status === 'aan' ? ' aan' : '');
            }
            allesK.onclick = async () => {
                status.className = 'swtstatus'; status.textContent = 'Bezig met aansluiten.';
                try { await SWT.midi.start(); } catch (e) {}
                await lijstApparaten();
                const kaart = apparaten.find(d => /minifuse/i.test(d.label || '')) || apparaten.find(d => /scarlett|focusrite|audio interface|usb audio/i.test(d.label || ''));
                if (kaart) { st.apparaat = kaart.deviceId; }
                if (!st.preset || !/gitaar/.test(st.preset)) { const p = PRESETS[0]; st.preset = p.id; Object.assign(st, p.zet); st.kanaal = p.kanaal; zet(); tekenPresets(); }
                vulApparaten(); selKan.value = st.kanaal; bewaar();
                const ok = await verbind();
                lampenBij();
                const M = SWT.midi; const regels = [];
                regels.push(kaart ? 'Geluidskaart gevonden: ' + kaart.label + '.' : 'Geen geluidskaart gezien; de standaardingang is gebruikt. Zit de usb-kabel erin? Klik dan nog eens.');
                regels.push(M.toegang ? (M.ingangen().length ? 'Midi aan: ' + M.ingangen().map(p => p.name).join(', ') + '.' : 'Midi aan, maar geen midi-apparaat gezien: zit de MIDI OUT van de microKORG in de MIDI IN van de geluidskaart?') : 'Midi mag niet; klik op het slotje in de adresbalk.');
                regels.push(ok ? 'Gitaar klaar op kanaal 1 (INST). Speel, of kies rechts Synth (microKORG) voor kanaal 3 en 4.' : 'De ingang wil nog niet; zie hierboven.');
                regels.push('OpenTheremin: open Theremin in het menu en klik daar op Verbinden (usb-c).');
                status.className = 'swtstatus ' + (ok ? 'goed' : 'fout'); status.textContent = regels.join(' ');
            };
            SWT.midi.opVerandering(() => { try { lampenBij(); } catch (e) {} });
            const status = document.createElement('p'); status.className = 'swtstatus'; status.textContent = 'Nog niet verbonden. Kies de ingang en klik op Verbinden.'; am.appendChild(status);
            const r1 = host.rij(am, 'Ingang'); const selApp = document.createElement('select'); selApp.title = 'Welke ingang van de computer of de geluidskaart'; r1.appendChild(selApp);
            const selKan = document.createElement('select'); [['L', 'kanaal 1'], ['R', 'kanaal 2'], ['LR', 'stereo 1+2']].forEach(([v, t]) => selKan.add(new Option(t, v))); selKan.value = st.kanaal; selKan.title = 'Welk kanaal van de geluidskaart'; r1.appendChild(selKan);
            selApp.onchange = () => { st.apparaat = selApp.value; bewaar(); if (stroom) verbind(); }; selKan.onchange = () => { st.kanaal = selKan.value; bewaar(); if (stroom) verbind(); };
            const r2 = host.rij(am);
            const verbK = document.createElement('button'); verbK.className = 'mini'; verbK.onclick = () => stroom ? ontkoppel() : verbind(); r2.appendChild(verbK);
            const monK = host.schakel(r2, 'Monitor', st.monitor, v => { st.monitor = v; bewaar(); zet(); }, 'Jezelf horen via de speakers. Zet uit als het rondzingt, of gebruik een koptelefoon');
            const meter = document.createElement('div'); meter.className = 'li-meter ingmeter'; meter.innerHTML = '<div class="li-meter-fill"></div>'; r2.appendChild(meter); const meterVul = meter.firstChild;
            host.knopje(host.rij(am), 'Gain', 0, 4, 0.01, st.gain, v => { st.gain = v; bewaar(); zet(); });
            const pm = host.module(rooster, { id: 'preset', nr: '2', naam: 'Wat sluit je aan', uitleg: 'Een voorinstelling zet de hele keten in één keer goed. Daarna mag je draaien.' });
            const pl = document.createElement('div'); pl.className = 'orklijst'; pm.appendChild(pl);
            const km = host.module(rooster, { id: 'keten', nr: '3', naam: 'Versterker en effecten', uitleg: 'Gate haalt de ruis tussen de noten weg, Comp maakt het gelijkmatig, Drive vervormt, Cabinet is de gitaarluidspreker, Toon van dof naar helder.' });
            const r3 = host.rij(km);
            const knoppen = {};
            [['gate', 'Gate', -70, -10, 1, ' dB'], ['comp', 'Comp', 0, 1, 0.01, ''], ['drive', 'Drive', 0, 1, 0.01, ''], ['toon', 'Toon', 0, 1, 0.01, ''], ['chorus', 'Chorus', 0, 1, 0.01, ''], ['echo', 'Echo', 0, 1, 0.01, ''], ['galm', 'Galm', 0, 1, 0.01, ''], ['volume', 'Volume', 0, 1.5, 0.01, '']].forEach(([id, label, lo, hi, stap, e]) => { knoppen[id] = host.knopje(r3, label, lo, hi, stap, st[id], v => { st[id] = v; bewaar(); zet(); }, e); });
            const cabK = host.schakel(r3, 'Cabinet', !!st.cab, v => { st.cab = v ? 1 : 0; bewaar(); zet(); }, 'De gitaarluidspreker: aan voor gitaar, uit voor synth en microfoon');
            const tm = host.module(rooster, { id: 'stem', nr: '4', naam: 'Stemapparaat', breed: true, uitleg: 'Sla een snaar aan: de naald laat zien hoe ver je van de noot zit. Groen is zuiver.' });
            const cv = document.createElement('canvas'); cv.className = 'vormcanvas stemcanvas'; tm.appendChild(cv);
            const r4 = host.rij(tm);
            host.keuze(r4, [['standaard', 'E A D G B E'], ['dropd', 'Drop D'], ['eb', 'Eb']], st.stemming, v => { st.stemming = v; bewaar(); }, 'De stemming van de gitaar');
            let opname = null; const opK = document.createElement('button'); opK.className = 'mini'; opK.textContent = '● Opnemen naar pad'; r4.appendChild(opK); const opInfo = document.createElement('span'); opInfo.className = 'swtklein'; r4.appendChild(opInfo);
            opK.onclick = () => {
                if (opname) { const o = opname; opname = null; o.proc.disconnect(); o.stil.disconnect(); try { uit.disconnect(o.proc); } catch (e) {} opK.textContent = '● Opnemen naar pad'; opK.classList.remove('aan'); const n = o.L.reduce((a, x) => a + x.length, 0); if (n < 2000) { opInfo.textContent = 'Te kort.'; return; } const b = c.createBuffer(2, n, c.sampleRate); let q = 0; o.L.forEach((x, i) => { b.copyToChannel(x, 0, q); b.copyToChannel(o.R[i], 1, q); q += x.length; }); const j = host.naarPad(b, (PRESETS.find(p => p.id === st.preset) || {}).naam || 'Ingang', null); opInfo.textContent = 'Staat op pad ' + (j + 1) + '.'; return; }
                if (!stroom) { opInfo.textContent = 'Verbind eerst de ingang.'; return; }
                const proc = c.createScriptProcessor(4096, 2, 2); const L = [], R = []; proc.onaudioprocess = e => { if (opname) { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); } };
                const stil = c.createGain(); stil.gain.value = 0; uit.connect(proc); proc.connect(stil); stil.connect(c.destination); opname = { proc, stil, L, R }; opK.textContent = '■ Stop, naar pad'; opK.classList.add('aan'); opInfo.textContent = 'Opnemen, met de effecten. Klik nog eens om te stoppen.';
            };
            const voet = document.createElement('div'); voet.className = 'plaatvoet'; voet.innerHTML = '<span class="uitleg">Zonder geluidskaart kan de microfooningang van de laptop ook, maar een gitaar heeft dan een adapter nodig en klinkt dun. Met de MiniFuse: gitaar op 1 (INST), microKORG op 3 en 4, en de midi van de microKORG via de plugin Midi.</span>'; k.plaat.appendChild(voet);

            function vulApparaten() { selApp.innerHTML = ''; selApp.add(new Option('standaardingang', '')); apparaten.forEach((d, i) => selApp.add(new Option(d.label || ('ingang ' + (i + 1)), d.deviceId))); selApp.value = apparaten.some(d => d.deviceId === st.apparaat) ? st.apparaat : ''; }
            function vulKnoppen() { verbK.textContent = stroom ? 'Verbreken' : 'Verbinden'; verbK.classList.toggle('aan', !!stroom); }
            function tekenPresets() { pl.innerHTML = ''; PRESETS.forEach(p => { const b = document.createElement('button'); b.className = 'orkknop' + (p.id === st.preset ? ' aan' : ''); b.textContent = p.naam; b.onclick = () => { st.preset = p.id; Object.assign(st, p.zet); st.kanaal = p.kanaal; selKan.value = p.kanaal; bewaar(); zet(); tekenPresets(); host.hint(p.naam + ' staat klaar.'); if (stroom) verbind(); }; pl.appendChild(b); }); }
            const g = cv.getContext('2d'); let loop = null; let laatste = { f: -1, t: 0 };
            function teken() {
                const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; if (cv.width !== Math.round(r.width * dpr)) { cv.width = r.width * dpr; cv.height = r.height * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); const W = r.width, H = r.height;
                an.getFloatTimeDomainData(anBuf); let s = 0; for (const x of anBuf) s += x * x; const db = 20 * Math.log10(Math.sqrt(s / anBuf.length) + 1e-6); meterVul.style.width = Math.max(0, Math.min(100, (db + 60) / 60 * 100)) + '%'; meterVul.classList.toggle('hot', db > -3);
                g.fillStyle = '#17120c'; g.fillRect(0, 0, W, H);
                let f = -1; if (stroom && performance.now() - laatste.t > 80) { gateAn.getFloatTimeDomainData(gateBuf); const groot = new Float32Array(2048); an.getFloatTimeDomainData(groot); f = toonhoogte(groot, c.sampleRate); laatste = { f, t: performance.now() }; } else f = laatste.f;
                const snaren = st.stemming === 'dropd' ? [38, 45, 50, 55, 59, 64] : st.stemming === 'eb' ? [39, 44, 49, 54, 58, 63] : SNAREN;
                const m = f > 0 ? 69 + 12 * Math.log2(f / 440) : null; let dichtst = -1; if (m !== null) { let best = 99; snaren.forEach((n, i) => { const d = Math.abs(m - n); if (d < best) { best = d; dichtst = i; } }); }
                const sw = W / 6; snaren.forEach((n, i) => { const x = i * sw + sw / 2; g.fillStyle = i === dichtst ? '#ff8a4a' : '#5a4a30'; g.fillRect(x - 1, H * 0.62, 2, H * 0.38); g.fillStyle = i === dichtst ? '#fff1cc' : '#9a8a6a'; g.font = (i === dichtst ? 'bold 13px' : '11px') + ' "Segoe UI", Helvetica, Arial'; g.textAlign = 'center'; g.fillText(host.nootNaam(n), x, H - 4); });
                const cx = W / 2; g.strokeStyle = '#5a4a30'; g.beginPath(); g.moveTo(40, H * 0.35); g.lineTo(W - 40, H * 0.35); g.stroke();
                for (let ct = -50; ct <= 50; ct += 10) { const x = cx + ct / 50 * (W / 2 - 50); g.fillStyle = ct === 0 ? '#4aff6a' : '#7a6744'; g.fillRect(x - 1, ct % 50 === 0 ? H * 0.25 : H * 0.3, 2, ct % 50 === 0 ? H * 0.2 : H * 0.1); }
                if (m !== null) { const doel = dichtst >= 0 ? snaren[dichtst] : Math.round(m); const cents = Math.max(-50, Math.min(50, (m - doel) * 100)); const x = cx + cents / 50 * (W / 2 - 50); g.fillStyle = Math.abs(cents) < 4 ? '#4aff6a' : Math.abs(cents) < 15 ? '#e8b54a' : '#ff4a5a'; g.beginPath(); g.moveTo(x, H * 0.2); g.lineTo(x - 7, H * 0.08); g.lineTo(x + 7, H * 0.08); g.fill(); g.textAlign = 'center'; g.font = 'bold 16px "Segoe UI", Helvetica, Arial'; g.fillText(host.nootNaam(Math.round(m)) + '  ' + (cents >= 0 ? '+' : '') + cents.toFixed(0) + ' ct', cx, H * 0.55); }
                else { g.fillStyle = '#9a8a6a'; g.font = '12px "Segoe UI", Helvetica, Arial'; g.textAlign = 'center'; g.fillText(stroom ? 'Sla een snaar aan' : 'Niet verbonden', cx, H * 0.55); }
                loop = requestAnimationFrame(teken);
            }
            loop = requestAnimationFrame(teken);
            tekenPresets(); vulKnoppen(); lijstApparaten().then(() => { try { lampenBij(); } catch (e) {} });
            const weg = host.sluitBij('ingang', k, () => { cancelAnimationFrame(loop); clearInterval(gateTimer); if (opname) opK.onclick(); ontkoppel(); try { chLfo.stop(); } catch (e) {} setTimeout(() => { try { uit.disconnect(); monitorG.disconnect(); } catch (e) {} }, 500); });
            return { st, verbind, ontkoppel, zet, presets: PRESETS, inn, uit, toonhoogte: (buf) => toonhoogte(buf, c.sampleRate), sluit: weg };
        }
    });
})();
