'use strict';
/* Theremin, naar de speeltechniek van Clara Rockmore.

   Een theremin bespeel je zonder aanraking: de ene hand bepaalt de toonhoogte,
   de andere het volume. Hier is je muis de hand: links-rechts is de toonhoogte,
   omhoog-omlaag het volume. Rockmore speelde zuiver door haar vingers in vaste
   standen te zetten en bewust vibrato te maken; de oefenstand laat een doelnoot
   zien zodat je dat kunt oefenen. Een midi-keyboard laat de theremin naar de
   noot glijden. */
/* De acht golfvormen uit de firmware van de OpenTheremin V4.5 (theremin_sintable0..7.h), als 24 harmonischen voor een PeriodicWave */
const OT_WAVETABLES = [{"real":[0.0,0.0095,0.0641,-0.0,0.0,0.0,0.0,0.0,-0.0,0.0,-0.0,0.0,0.0,0.0,0.0,0.0,0.0,0.0,-0.0,-0.0,-0.0,0.0,0.0,0.0,0.0],"imag":[0.0,0.9864,0.0761,-0.0,0.0,0.0,-0.0,-0.0,-0.0,0.0,0.0,0.0,-0.0,-0.0,0.0,0.0,-0.0,0.0,-0.0,0.0,0.0,0.0,-0.0,-0.0,-0.0]},{"real":[0.0,0.1852,-0.1588,0.0998,-0.0193,-0.0032,0.0027,-0.0029,0.0009,0.0034,-0.0017,-0.0012,0.0005,-0.0002,-0.0003,0.0008,0.0003,-0.0006,-0.0003,0.0004,0.0004,-0.0,-0.0001,-0.0001,0.0001],"imag":[0.0,0.7772,-0.3242,-0.0325,0.0213,0.0206,0.0029,-0.0098,-0.0049,0.002,0.0027,0.0013,-0.0022,-0.0024,0.0005,0.002,-0.0003,-0.0004,0.0001,0.0001,-0.0001,-0.0001,-0.0001,0.0,0.0001]},{"real":[0.0,-0.2006,0.1032,0.11,0.0415,-0.017,-0.0008,-0.0091,-0.0088,-0.0025,-0.0082,0.0037,0.0047,-0.0066,0.0131,-0.0013,0.0058,-0.0011,0.0037,-0.0032,-0.0039,-0.0003,-0.0012,-0.0004,-0.0002],"imag":[0.0,0.7334,-0.0526,0.0126,-0.038,-0.0215,-0.0283,-0.0018,-0.0196,-0.0215,-0.0044,0.012,0.0052,-0.002,0.0007,-0.0016,0.002,-0.0078,-0.0018,-0.0089,0.0019,-0.0046,0.0001,0.0012,0.0002]},{"real":[0.0,-0.1312,0.13,-0.0317,-0.0194,-0.0107,0.0192,0.0095,0.0163,0.0071,0.005,0.0036,-0.0035,-0.0016,-0.0025,-0.0027,-0.0028,-0.0025,-0.002,-0.0007,-0.0005,0.0008,-0.0007,0.0006,0.0005],"imag":[0.0,0.8598,-0.1773,0.0789,-0.0026,-0.0035,-0.0145,-0.0082,-0.0205,-0.0076,-0.0068,-0.0068,-0.0023,0.0001,0.0005,-0.0016,0.0006,-0.0001,0.0016,0.0023,0.0,0.0017,0.0006,0.0006,-0.0006]},{"real":[0.0,-0.0615,-0.0329,-0.0411,-0.0306,0.0023,-0.0103,0.0351,0.0114,0.023,0.0131,0.0137,0.0104,0.0077,0.0056,0.0032,0.0034,0.0018,0.0034,0.0024,0.0037,0.0019,0.003,0.0027,0.0019],"imag":[0.0,1.0351,-0.0226,0.1287,0.0158,0.0337,-0.0004,-0.0035,0.0043,0.0034,0.0074,0.0072,0.0099,0.0047,0.0068,0.0017,0.0026,0.0025,0.0006,0.0016,-0.0017,0.0014,-0.0015,0.0021,-0.0001]},{"real":[0.0,-0.1298,0.0321,0.0529,0.003,-0.0143,0.0112,0.018,0.004,-0.0051,0.0013,0.0043,0.0016,0.0001,0.0001,0.0014,0.0005,-0.0009,-0.0,0.0012,0.0008,0.001,0.0008,0.0001,0.0001],"imag":[0.0,0.7979,0.0156,-0.0872,-0.0142,0.0059,-0.004,-0.0058,-0.0024,0.0023,0.0045,0.0027,0.0003,0.0002,0.0007,0.0015,0.0004,-0.0012,-0.0004,0.0002,0.0006,-0.0001,0.0004,0.0008,0.0005]},{"real":[0.0,0.1506,-0.2145,0.2943,-0.1463,-0.1062,0.0236,0.0009,-0.0399,0.0266,-0.0048,0.0314,-0.0406,-0.0123,0.0256,-0.016,-0.0123,0.0141,-0.0024,-0.0017,-0.0131,0.0052,0.0098,-0.0171,-0.0008],"imag":[0.0,0.7802,0.022,0.1021,-0.2593,0.109,0.0193,-0.024,0.0231,0.011,0.0062,-0.0147,-0.0237,0.0372,-0.0011,-0.0206,0.0239,-0.0003,-0.0053,-0.0038,0.0013,0.013,-0.0105,-0.007,0.0172]},{"real":[0.0,0.0124,0.0211,0.0764,-0.0101,0.0113,-0.031,-0.0059,-0.015,-0.0049,-0.0,0.004,0.0032,0.0019,-0.0004,-0.0042,-0.0035,-0.0031,-0.0014,0.0002,0.002,0.001,0.001,-0.0007,0.0006],"imag":[0.0,0.8875,-0.2144,0.0901,-0.0623,-0.0126,-0.0086,0.0,0.0049,0.0066,0.0105,0.0013,0.0022,-0.0038,-0.0042,-0.0019,-0.0011,0.0029,0.0014,0.002,0.0023,-0.001,0.0001,-0.002,0.0006]}];
SWT.registreer({
    id: 'theremin', naam: 'Theremin', knop: 'Theremin', pionier: 'Clara Rockmore',
    uitleg: 'Spelen zonder aanraking, naar Clara Rockmore: de muis links-rechts is de toon, omhoog-omlaag het volume',
    open(host) {
        const c = host.ctx();
        const st = { laag: 48, hoog: 84, golf: 0.25, vibrato: 0.25, glijden: 0.04, galm: 0.4, raster: 'vrij', oefen: false, doel: 60, bend: 2, klank: 'studio' };
        // geluid: een sinus met een beetje boventonen, zoals het vroege instrument
        const osc = c.createOscillator(); const osc2 = c.createOscillator(); osc2.type = 'triangle';
        const g2 = c.createGain(); const vol = c.createGain(); vol.gain.value = 0;
        const vib = c.createOscillator(); vib.frequency.value = 5.6; const vibG = c.createGain(); vibG.gain.value = 0;
        vib.connect(vibG); vibG.connect(osc.frequency); vibG.connect(osc2.frequency);
        const kleur = c.createBiquadFilter(); kleur.type = 'lowpass'; kleur.frequency.value = 3200;
        osc.connect(kleur); osc2.connect(g2); g2.connect(kleur); kleur.connect(vol);
        const uit = c.createGain(); uit.gain.value = 0.8; vol.connect(uit); uit.connect(host.uitgang());
        const galm = host.galm(2.6); const galmG = c.createGain(); vol.connect(galmG); galmG.connect(galm); galm.connect(uit);
        [osc, osc2, vib].forEach(o => o.start());
        const zet = () => { const nu = c.currentTime; g2.gain.setTargetAtTime(st.golf * 0.6, nu, 0.05); galmG.gain.setTargetAtTime(st.galm, nu, 0.05); };
        zet();

        const k = host.kast({ id: 'theremin', model: 'Theremin', naar: 'Naar Clara Rockmore (1911–1998): spelen zonder aanraking, met vaste vingerstanden en bewust vibrato', breedte: 1100 });
        const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);
        const veldM = host.module(rooster, { id: 'veld', nr: '', naam: 'Het veld', breed: true, uitleg: 'Links-rechts: toonhoogte. Omhoog: harder. Klik en houd vast om te spelen, of zet Muis vast aan.' });
        const cv = document.createElement('canvas'); cv.className = 'thereminveld'; veldM.appendChild(cv);
        const r1 = host.rij(veldM);
        host.keuze(r1, [['vrij', 'vrij, zoals het echte instrument'], ['chrom', 'naar halve tonen trekken'], ['majeur', 'naar de toonladder trekken'], ['penta', 'naar pentatoniek trekken']], st.raster, v => { st.raster = v; teken(); }, 'Hoe sterk de toon naar een noot wordt getrokken. Vrij is zoals Rockmore speelde: alles op het gehoor');
        const selBereik = host.keuze(r1, [['36', 'C2 tot C5'], ['48', 'C3 tot C6'], ['60', 'C4 tot C7']], st.laag, v => { st.laag = +v; st.hoog = st.laag + 36; teken(); }, 'Het bereik van het veld');
        const oef = host.schakel(r1, 'Oefenen: raak de noot', false, v => { st.oefen = v; nieuweDoel(); }, 'Er verschijnt een doelnoot. Speel hem zuiver, net als Rockmore met haar vaste vingerstanden');
        const score = document.createElement('span'); score.className = 'swtklein'; r1.appendChild(score);
        const klankM = host.module(rooster, { id: 'klank', nr: '', naam: 'Klank', uitleg: 'Golf mengt een driehoek bij de sinus. Vibrato is de trilling van je hand. Glijden is hoe snel de toon je hand volgt.' });
        const r2 = host.rij(klankM);
        host.knopje(r2, 'Golf', 0, 1, 0.01, st.golf, v => { st.golf = v; zet(); });
        host.knopje(r2, 'Vibrato', 0, 1, 0.01, st.vibrato, v => { st.vibrato = v; });
        host.knopje(r2, 'Glijden', 0.005, 0.3, 0.005, st.glijden, v => { st.glijden = v; }, ' s');
        host.knopje(r2, 'Galm', 0, 1, 0.01, st.galm, v => { st.galm = v; zet(); });
        // de OpenTheremin V4.5 aan de usb-c (via Midi, USB-serieel) of een keyboard: buigbereik en de klank van het echte instrument
        const golven = {}; const golf = (i) => { if (!golven[i]) { const t = OT_WAVETABLES[i]; golven[i] = c.createPeriodicWave(new Float32Array(t.real), new Float32Array(t.imag)); } return golven[i]; };
        const r2b = host.rij(klankM);
        const zetKlank = (v) => { st.klank = v; if (v === 'studio') osc.type = 'sine'; else osc.setPeriodicWave(golf(+v.slice(2))); };
        const selKlank = host.keuze(r2b, [['studio', 'klank: studio (sinus en driehoek)']].concat(OT_WAVETABLES.map((_, i) => ['ot' + i, 'klank: OpenTheremin golfvorm ' + (i + 1)])), st.klank, zetKlank, 'De acht golfvormen uit de firmware van de OpenTheremin V4.5 (de Timbre-knop), of de klank van de studio. Met de OpenTheremin aan de usb volgt dit je knop TIMBRE');
        host.keuze(r2b, [1, 2, 4, 5, 7, 12, 24, 48].map(b => [String(b), 'buigbereik ' + b + (b === 1 ? ' halve toon' : ' halve tonen')]), String(st.bend), v => { st.bend = +v; }, 'Pitchbendbereik, gelijk aan de instelling op de OpenTheremin of je keyboard. De OpenTheremin kent 1, 2, 4, 5, 7, 12, 24 en 48 halve tonen, standaard 2');
        // de echte OpenTheremin. Anne kocht hem bij Gaudi en gebruikt hun firmware (18-11-2026).
        // Die firmware stuurt over usb alleen tekstregels op 57600 bps: OCT+1, OCT+0, OCT-1 bij REGISTER en WAV=n bij TIMBRE
        // (build.h: SERIAL_PORT_MODE_DEBUG, SERIAL_SPEED_DEBUG 57600; application.cpp: ui_potis_read_all).
        // Toonhoogte en volume komen via de audio-uitgang op de geluidskaart. De midi-firmware van Dhamelincourt blijft als keuze.
        const otM = host.module(rooster, { id: 'ot', nr: '', naam: 'OpenTheremin', breed: true, uitleg: 'Het echte instrument. Usb: je knoppen REGISTER en TIMBRE zetten het bereik en de golfvorm hier. Geluidskaart: de echte klank, met toonhoogte en volume in het veld.' });
        const otR = host.rij(otM, 'Usb');
        // swt: de samengevoegde firmware in opentheremin\firmware\Open_Theremin_V4_SWT (Gaudi V4.5 met de midi van Dhamelincourt, 18-11-2026)
        const FW = { swt: [115200, 'midi'], gaudi: [57600, 'tekst'], midi115200: [115200, 'midi'], midi31250: [31250, 'midi'] };
        let fwKeuze = 'gaudi'; try { fwKeuze = localStorage.getItem('swt-otfirmware') || 'gaudi'; } catch (e) {}
        if (!FW[fwKeuze]) fwKeuze = 'gaudi';
        const otFw = host.keuze(otR, [['swt', 'SWT-firmware: Gaudi met midi (115200 bps)'], ['gaudi', 'firmware van Gaudi (57600 bps)'], ['midi115200', 'midi-firmware Dhamelincourt, usb (115200 bps)'], ['midi31250', 'midi-firmware Dhamelincourt, DIN (31250 bps)']], fwKeuze, v => { try { localStorage.setItem('swt-otfirmware', v); } catch (e) {} }, 'Welke firmware op de OpenTheremin staat. SWT-firmware: die van Gaudi met midi erin, de knoppen houden hun functie en de plugin volgt ze. Gaudi: alleen de stand van REGISTER en TIMBRE als tekst. Dhamelincourt: midi, REGISTER en TIMBRE zijn dan een instelmenu');
        const otKnop = document.createElement('button'); otKnop.className = 'mini'; otKnop.textContent = 'Verbinden'; otKnop.title = 'De browser vraagt welke seriële poort: kies die van de OpenTheremin'; otR.appendChild(otKnop);
        const otLamp = document.createElement('i'); otLamp.className = 'swtlamp'; otR.appendChild(otLamp);
        const otInfo = document.createElement('span'); otInfo.className = 'swtklein'; otR.appendChild(otInfo);
        otKnop.onclick = async () => { if (SWT.midi.serieel.poort) { await SWT.midi.stopSerieel(); return; } const [baud, modus] = FW[otFw.value]; if (modus === 'midi') SWT.midi.bestemming = 'theremin'; await SWT.midi.startSerieel(baud, modus); };
        const otVul = () => { const S = SWT.midi.serieel; otLamp.classList.toggle('aan', S.status === 'aan'); otKnop.textContent = S.poort ? 'Verbreken' : 'Verbinden';
            otInfo.textContent = S.status === 'fout' ? S.fout : S.status !== 'aan' ? 'Steek de usb-c in, kies de firmware en klik op Verbinden'
                : S.modus === 'tekst' ? 'Open op ' + S.baud + ' bps, ' + S.berichten + ' regels' + (S.laatsteRegel ? ', laatste: ' + S.laatsteRegel : '. Draai aan REGISTER of TIMBRE')
                : 'Open op ' + S.baud + ' bps, ' + S.berichten + ' berichten; de noten gaan naar dit veld'; };
        const otAf = SWT.midi.opVerandering(otVul); otVul();
        // REGISTER: OCT-1, OCT+0, OCT+1 kiest hier het bereik (benadering: drie bereiken van drie octaven); TIMBRE: WAV=0..7 kiest de golfvorm
        const OCT = { '-1': 36, '+0': 48, '+1': 60 };
        const regelAf = SWT.midi.opRegel(r => {
            let m = /^OCT([+-][01])/.exec(r);
            if (m && OCT[m[1]] !== undefined) { st.laag = OCT[m[1]]; st.hoog = st.laag + 36; selBereik.value = String(st.laag); teken(); return; }
            m = /^WAV=(\d+)/.exec(r);
            if (m) { const i = Math.max(0, Math.min(7, parseInt(m[1], 10))); zetKlank('ot' + i); selKlank.value = 'ot' + i; }
        });
        // SWT-firmware: REGISTER als controller 9 (0 = OCT-1, 64 = OCT+0, 127 = OCT+1), TIMBRE als programmawissel 0..7 (midi.cpp)
        const knopAf = SWT.midi.luister(b => {
            const S = SWT.midi.serieel; if (otFw.value !== 'swt' || S.status !== 'aan' || b.poort !== S.naam) return;
            if (b.soort === 'cc' && b.cc === 9) { st.laag = b.waarde < 32 ? 36 : b.waarde > 96 ? 60 : 48; st.hoog = st.laag + 36; selBereik.value = String(st.laag); teken(); }
            else if (b.soort === 'programma') { const i = Math.max(0, Math.min(7, b.programma)); zetKlank('ot' + i); selKlank.value = 'ot' + i; }
        });

        // de audio-uitgang van de theremin op een ingang van de geluidskaart: echte klank, toonhoogte en volume
        const otA = host.rij(otM, 'Geluidskaart');
        const selIn = document.createElement('select'); selIn.title = 'De ingang waar de audio-uitgang van de theremin op zit, bijvoorbeeld de MiniFuse'; otA.appendChild(selIn);
        const selKan = host.keuze(otA, [['L', 'ingang 1 (links)'], ['R', 'ingang 2 (rechts)'], ['LR', 'beide']], 'L', () => { if (echt) echtAan(); }, 'Op welke ingang van de geluidskaart de kabel van de theremin zit');
        const echtKnop = document.createElement('button'); echtKnop.className = 'mini'; echtKnop.textContent = 'Echte klank aan'; echtKnop.title = 'Je hoort de theremin zelf, met de galm van deze plugin. De klank van de plugin zwijgt dan; het veld laat zien welke noot je speelt'; otA.appendChild(echtKnop);
        const echtLamp = document.createElement('i'); echtLamp.className = 'swtlamp'; otA.appendChild(echtLamp);
        const echtInfo = document.createElement('span'); echtInfo.className = 'swtklein'; echtInfo.textContent = 'Kabel van de audio-uitgang naar een ingang van de geluidskaart, dan Echte klank aan'; otA.appendChild(echtInfo);
        let echt = null;
        async function vulIn() {
            try {
                const a = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); const oud = selIn.value;
                selIn.innerHTML = ''; selIn.add(new Option('standaardingang', '')); a.forEach((d, i) => selIn.add(new Option(d.label || ('ingang ' + (i + 1)), d.deviceId)));
                const kaart = a.find(d => /minifuse/i.test(d.label || ''));
                selIn.value = oud && a.some(d => d.deviceId === oud) ? oud : (kaart ? kaart.deviceId : '');
            } catch (e) {}
        }
        vulIn(); selIn.onchange = () => { if (echt) echtAan(); };
        function toonhoogte(buf, sr) {   // autocorrelatie, zoals het stemapparaat in Ingang
            const n = buf.length; let best = -1, bestR = 0; const maxLag = Math.floor(sr / 60), minLag = Math.floor(sr / 1500);
            for (let lag = minLag; lag < maxLag; lag++) { let acf = 0, m = 0; for (let i = 0; i < n - lag; i++) { acf += buf[i] * buf[i + lag]; m += buf[i] * buf[i] + buf[i + lag] * buf[i + lag]; } const r = m ? 2 * acf / m : 0; if (r > bestR) { bestR = r; best = lag; } if (bestR > 0.9 && r < bestR - 0.1) break; }
            return bestR > 0.6 && best > 0 ? sr / best : -1;
        }
        function echtUit() {
            if (!echt) return; const e = echt; echt = null; st.echt = false;
            clearInterval(e.klok); [e.bron, e.split, e.mono].forEach(n => { try { n && n.disconnect(); } catch (x) {} }); e.stroom.getTracks().forEach(tr => tr.stop());
            echtKnop.textContent = 'Echte klank aan'; echtKnop.classList.remove('aan'); echtLamp.classList.remove('aan'); echtInfo.textContent = 'Uit. De klank van de plugin speelt weer'; ps.aan = false; speel(); teken();
        }
        async function echtAan() {
            echtUit();
            let stroom;
            try { const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } }; if (selIn.value) audio.deviceId = { exact: selIn.value }; stroom = await navigator.mediaDevices.getUserMedia({ audio }); }
            catch (e) { echtInfo.textContent = 'De ingang mag niet of is er niet: ' + e.message + '. Klik op het slotje links van het adres en sta de microfoon (de geluidskaart) toe.'; return; }
            await vulIn();
            const spoor = stroom.getAudioTracks()[0]; const nk = (spoor.getSettings && spoor.getSettings().channelCount) || 1;
            const bron = c.createMediaStreamSource(stroom); const mono = c.createGain(); let split = null;
            if (selKan.value !== 'LR' && nk >= 2) { split = c.createChannelSplitter(2); bron.connect(split); split.connect(mono, selKan.value === 'R' ? 1 : 0); } else bron.connect(mono);
            const an = c.createAnalyser(); an.fftSize = 2048; mono.connect(an); mono.connect(uit); mono.connect(galmG);
            st.echt = true; vol.gain.setTargetAtTime(0, c.currentTime, 0.03);
            const buf = new Float32Array(an.fftSize);
            const klok = setInterval(() => {
                an.getFloatTimeDomainData(buf); let rms = 0; for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]; rms = Math.sqrt(rms / buf.length);
                ps.aan = rms > 0.008; ps.y = 1 - Math.min(1, rms * 4);
                if (ps.aan) { const f = toonhoogte(buf, c.sampleRate); if (f > 0) { const n = 69 + 12 * Math.log2(f / 440); ps.n = n; ps.x = Math.max(0, Math.min(1, (n - st.laag) / (st.hoog - st.laag))); oefenTest(n); if (!gespeeld.length || Math.abs(gespeeld[gespeeld.length - 1].noot - Math.round(n)) >= 1) gespeeld.push({ t: c.currentTime, noot: Math.round(n) }); } }
                teken();
            }, 40);
            echt = { stroom, bron, split, mono, klok };
            echtKnop.textContent = 'Echte klank uit'; echtKnop.classList.add('aan'); echtLamp.classList.add('aan');
            echtInfo.textContent = 'Verbonden: ' + (spoor.label || 'ingang') + '. Je hoort de theremin zelf; gebruik een koptelefoon.';
        }
        echtKnop.onclick = () => echt ? echtUit() : echtAan();

        // gegevens van gaudi.ch en GitHub, opgehaald 18-11-2026 (Anne: "neem op in de plugin"; "ik heb hem gekocht, dus daarom gebruik hun firmware")
        const otMeer = document.createElement('details'); otMeer.className = 'spmeer otmeer';
        otMeer.innerHTML = '<summary title="Wat de OpenTheremin is, wat hij stuurt en hoe je hem instelt">Over de OpenTheremin, met bronnen</summary>'
            + '<p class="stemuitleg">De OpenTheremin V4 is een open-source theremin op basis van Arduino. Versie 4 kwam uit ter ere van de 125e verjaardag van Lev Termen, de uitvinder van de theremin. Het ontwerp is van Peter van der Beek. [1]</p>'
            + '<p class="stemuitleg">De software en de elektronica zijn open source en staan op GitHub, onder de licentie GPL-3.0. [2]</p>'
            + '<p class="stemuitleg">De firmware van Gaudi zelf stuurt over de usb tekstregels op 57600 bps: OCT+1, OCT+0 of OCT-1 als je REGISTER draait, en WAV= met een getal als je TIMBRE draait. Toonhoogte en volume gaan niet over de usb. [5] Daarom volgt deze plugin via de usb je knoppen, en hoort hij toonhoogte en volume via de geluidskaart.</p>'
            + '<p class="stemuitleg">De SWT-firmware is de firmware van Gaudi met de midi van Dhamelincourt erin, samengevoegd voor deze studio (map opentheremin\\firmware\\Open_Theremin_V4_SWT, licentie GPL-3.0). Hij stuurt over usb op 115200 bps noot, pitchbend (buigbereik 2) en de lus als controller 7. REGISTER en TIMBRE houden hun functie en gaan als controller 9 en als programmawissel mee, zodat bereik en golfvorm hier meeschakelen. [3] [5]</p>'
            + '<p class="stemuitleg">Met de midi-firmware van Vincent Dhamelincourt stuurt hij wel midi: over usb op 115200 bps, op een DIN-midiplug op 31250 bps. Hij stuurt dan een noot zodra de volumehand over de drempel komt, pitchbend als de toonhand beweegt, en de lus standaard als controller 7 (volume). Een lus op controller 1 of 11 werkt hier ook als volume, controller 74 stuurt de klankkleur. De mute-knop stuurt All Notes Off. Kies dan hetzelfde buigbereik als op het instrument. [3]</p>'
            + '<p class="stemuitleg">Kalibreren doe je door de knop 5 seconden ingedrukt te houden. [3]</p>'
            + '<p class="stemuitleg">De CV-uitgang is een stereo-jack van 3,5 mm: toonhoogte rechts, volume links, 1 volt per octaaf. Die gaat naar een synth of filter met CV-ingangen. [4]</p>'
            + '<p class="stemuitleg">Bronnen: [1] <a href="https://www.gaudi.ch/OpenTheremin/" target="_blank" rel="noopener">OpenTheremin, GaudiLabs</a>; [2] <a href="https://github.com/GaudiLabs/OpenThereminV4" target="_blank" rel="noopener">GaudiLabs/OpenThereminV4 op GitHub</a>; [3] <a href="https://www.gaudi.ch/OpenTheremin/index.php/opentheremin-v4/midi-interface" target="_blank" rel="noopener">MIDI-interface</a>; [4] <a href="https://www.gaudi.ch/OpenTheremin/index.php/opentheremin-v4/control-voltage-gate" target="_blank" rel="noopener">Control voltage en gate</a>; [5] de firmware van Gaudi: <a href="https://github.com/GaudiLabs/OpenThereminV4/blob/main/Software/Open_Theremin_V4/build.h" target="_blank" rel="noopener">build.h</a> en <a href="https://github.com/GaudiLabs/OpenThereminV4/blob/main/Software/Open_Theremin_V4/application.cpp" target="_blank" rel="noopener">application.cpp</a>. Verder: <a href="https://www.gaudi.ch/OpenTheremin/index.php/opentheremin-v4/build-instructions" target="_blank" rel="noopener">bouwinstructies</a>, <a href="https://github.com/MrDham/OpenTheremin_V4_with_MIDI" target="_blank" rel="noopener">midi-firmware</a>, <a href="https://gaudishop.ch/index.php/product-category/opentheremin/" target="_blank" rel="noopener">winkel</a>.</p>';
        otM.appendChild(otMeer);
        const verhaalM = host.module(rooster, { id: 'verhaal', nr: '', naam: 'Clara Rockmore' });
        verhaalM.innerHTML += '<p class="stemuitleg">Clara Rockmore was violiste en werd de bekendste thereminspeelster. Zij werkte met Leon Theremin aan het instrument zelf, zodat het preciezer en sneller reageerde, en ontwikkelde een vingertechniek waarmee je zonder aanraking zuiver speelt. Meer over haar op <a href="pioniers/rockmore.html">haar pagina</a>.</p>';
        const kijk = host.module(rooster, { id: 'kijk', nr: '', naam: 'Opnemen' });
        const r3 = host.rij(kijk);
        let opname = null; const gespeeld = [];
        const op = document.createElement('button'); op.className = 'mini'; op.textContent = '● Opnemen naar pad'; r3.appendChild(op);
        op.onclick = () => {
            if (opname) { const o = opname; opname = null; o.tap.disconnect(); o.proc.disconnect(); op.textContent = '● Opnemen naar pad'; op.classList.remove('aan'); const n = o.stukken.reduce((a, x) => a + x.length, 0); if (n < 2000) return; const b = c.createBuffer(1, n, c.sampleRate); let p = 0; o.stukken.forEach(x => { b.copyToChannel(x, 0, p); p += x.length; }); const j = host.naarPad(b, 'Theremin', null); host.hint('De theremin staat op pad ' + (j + 1) + '.'); return; }
            const tap = c.createGain(); uit.connect(tap); const proc = c.createScriptProcessor(4096, 1, 1); const stukken = [];
            proc.onaudioprocess = e => { if (opname) stukken.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
            tap.connect(proc); const stil = c.createGain(); stil.gain.value = 0; proc.connect(stil); stil.connect(c.destination);
            opname = { tap, proc, stukken }; op.textContent = '■ Stop, naar pad'; op.classList.add('aan');
        };
        const voet = document.createElement('div'); voet.className = 'plaatvoet';
        voet.innerHTML = '<span class="uitleg">Rechtermuisknop of Muis vast: je hele muismat wordt het veld, Escape laat los. Met een midi-keyboard glijdt de theremin naar de noot die je speelt. De OpenTheremin: met de usb-c volgt deze plugin je knoppen REGISTER en TIMBRE, met de audio-uitgang op de geluidskaart hoor je de echte klank en ziet het veld welke noot je speelt. Onder OpenTheremin staat wat hij stuurt en hoe je hem instelt.</span>';
        k.plaat.appendChild(voet);

        // ---- spelen ----
        const LADDERS = { chrom: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], majeur: [0, 2, 4, 5, 7, 9, 11], penta: [0, 2, 4, 7, 9] };
        const ps = { x: 0.5, y: 0.5, aan: false, vast: false, n: 60, beweging: 0 };
        const nootVanX = (x) => {
            let n = st.laag + x * (st.hoog - st.laag);
            if (st.raster !== 'vrij') { const lad = LADDERS[st.raster]; let best = n, af = 99; for (let m = Math.floor(n) - 12; m <= Math.ceil(n) + 12; m++) if (lad.includes(((m % 12) + 12) % 12) && Math.abs(m - n) < af) { af = Math.abs(m - n); best = m; } n = n + (best - n) * 0.85; }
            return n;
        };
        const speel = () => {
            const nu = c.currentTime; const n = st.echt ? ps.n : nootVanX(ps.x); ps.n = n;
            const f = 440 * Math.pow(2, (n - 69) / 12);
            osc.frequency.setTargetAtTime(f, nu, st.glijden); osc2.frequency.setTargetAtTime(f, nu, st.glijden);
            const v = ps.aan && !st.echt ? Math.pow(Math.max(0, 1 - ps.y), 1.6) * 0.5 : 0;
            vol.gain.setTargetAtTime(v, nu, 0.03);
            vibG.gain.setTargetAtTime(f * 0.012 * st.vibrato * Math.min(1, 0.3 + ps.beweging), nu, 0.1);
            if (ps.aan && v > 0.02 && (!gespeeld.length || Math.abs(gespeeld[gespeeld.length - 1].noot - Math.round(n)) >= 1)) gespeeld.push({ t: nu, noot: Math.round(n) });
            oefenTest(n);
        };
        function oefenTest(n) { if (st.oefen && ps.aan) { const af = Math.abs(n - st.doel) * 100; if (af < 15) { ps.raak = (ps.raak || 0) + 1; if (ps.raak > 25) { score.textContent = 'Zuiver: ' + host.nootNaam(st.doel) + ' binnen ' + Math.round(af) + ' cent.'; nieuweDoel(); } } else ps.raak = 0; } }
        function nieuweDoel() { ps.raak = 0; if (!st.oefen) { score.textContent = ''; teken(); return; } const lad = LADDERS.majeur; let d; do { d = st.laag + 6 + Math.floor(Math.random() * 24); } while (!lad.includes(d % 12)); st.doel = d; teken(); }
        const g = cv.getContext('2d');
        function teken() {
            const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
            const Wd = r.width, H = r.height;
            const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#20180f'); bg.addColorStop(1, '#3a2a18'); g.fillStyle = bg; g.fillRect(0, 0, Wd, H);
            for (let n = st.laag; n <= st.hoog; n++) {
                const x = (n - st.laag) / (st.hoog - st.laag) * Wd; const naam = host.nootNaam(n); const zwart = naam.includes('#');
                g.strokeStyle = zwart ? 'rgba(255,230,180,.08)' : 'rgba(255,230,180,.22)'; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke();
                if (n % 12 === 0) { g.fillStyle = 'rgba(255,236,200,.7)'; g.font = '11px "Segoe UI", Helvetica, Arial'; g.fillText(naam, x + 3, H - 6); }
            }
            if (st.oefen) { const x = (st.doel - st.laag) / (st.hoog - st.laag) * Wd; g.fillStyle = 'rgba(224,85,58,.25)'; g.fillRect(x - 6, 0, 12, H); g.fillStyle = '#ffb59e'; g.font = '700 13px "Segoe UI", Helvetica, Arial'; g.fillText('doel ' + host.nootNaam(st.doel), x + 8, 18); }
            // de antenne rechts, de lus links: een eenvoudige tekening van het instrument
            g.strokeStyle = 'rgba(232,201,120,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Wd - 14, H); g.lineTo(Wd - 14, 10); g.stroke(); g.lineWidth = 1;
            const x = ps.x * Wd, y = ps.y * H;
            if (ps.aan || ps.vast) {
                const glow = g.createRadialGradient(x, y, 2, x, y, 60); glow.addColorStop(0, 'rgba(255,214,140,.55)'); glow.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = glow; g.fillRect(x - 60, y - 60, 120, 120);
                g.fillStyle = '#ffe9c2'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
                g.fillStyle = 'rgba(255,236,200,.85)'; g.font = '12px "Segoe UI", Helvetica, Arial';
                const n = ps.n, rond = Math.round(n); g.fillText(host.nootNaam(rond) + '  ' + (n - rond >= 0 ? '+' : '') + Math.round((n - rond) * 100) + ' ct', x + 10, y - 10);
            }
        }
        const plek = (e) => { const r = cv.getBoundingClientRect(); if (ps.vast) { ps.x = Math.max(0, Math.min(1, ps.x + e.movementX / r.width)); ps.y = Math.max(0, Math.min(1, ps.y + e.movementY / r.height)); } else { ps.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); ps.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); } ps.beweging = Math.min(1, ps.beweging * 0.9 + Math.abs(e.movementX || 0) * 0.02); };
        cv.addEventListener('pointerdown', e => { if (e.button === 2) return; cv.setPointerCapture(e.pointerId); ps.aan = true; plek(e); speel(); teken(); });
        cv.addEventListener('pointermove', e => { plek(e); speel(); teken(); });
        const los = () => { if (!ps.vast) { ps.aan = false; speel(); teken(); } };
        cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
        cv.addEventListener('contextmenu', e => { e.preventDefault(); cv.requestPointerLock(); });
        const lock = () => { ps.vast = document.pointerLockElement === cv; ps.aan = ps.vast; speel(); teken(); };
        document.addEventListener('pointerlockchange', lock);
        const rs = () => teken(); window.addEventListener('resize', rs);
        setTimeout(teken, 30);

        const weg = host.sluitBij('theremin', k, () => {
            if (document.pointerLockElement === cv) document.exitPointerLock();
            document.removeEventListener('pointerlockchange', lock); window.removeEventListener('resize', rs); otAf(); regelAf(); knopAf(); echtUit();
            vol.gain.setTargetAtTime(0, c.currentTime, 0.05); setTimeout(() => { [osc, osc2, vib].forEach(o => { try { o.stop(); } catch (e) {} }); try { uit.disconnect(); } catch (e) {} }, 400);
        });
        const midiVast = new Set();
        return {
            uit,
            noteOn(n, kracht) { midiVast.add(n); ps.noot = n; ps.buiging = 0; ps.x = Math.max(0, Math.min(1, (n - st.laag) / (st.hoog - st.laag))); ps.y = 1 - Math.min(1, 0.35 + (kracht || 0.8) * 0.6); ps.aan = true; speel(); teken(); },
            noteOff(n) { midiVast.delete(n); if (!midiVast.size && !ps.vast) { ps.aan = false; speel(); teken(); } },
            allesUit() { midiVast.clear(); ps.aan = false; speel(); },
            // pitchbend -1..1 ten opzichte van de laatste noot, met het buigbereik; zo volgt het veld de OpenTheremin of het wiel van een keyboard
            buig(b) { ps.buiging = b; const n = (ps.noot === undefined ? Math.round(ps.n) : ps.noot) + b * st.bend; ps.x = Math.max(0, Math.min(1, (n - st.laag) / (st.hoog - st.laag))); speel(); teken(); },
            // volume (controller 7), expressie (11) of modulatie (1): de volumehand van de OpenTheremin
            cc(nr, w) { if (nr === 7 || nr === 11 || nr === 1) { ps.y = 1 - w / 127; if (midiVast.size) { speel(); teken(); } } else if (nr === 74) { kleur.frequency.setTargetAtTime(300 * Math.pow(40, w / 127), c.currentTime, 0.03); } },
            st, ps, sluit: weg
        };
    }
});
