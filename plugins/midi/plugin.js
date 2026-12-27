'use strict';
/* Midi, een plugin voor de studio.
   Sluit een keyboard of synth aan (via een audio-interface met midi, of usb),
   kies waar de noten heen gaan, neem op naar een pad of naar een .mid-bestand,
   en stuur programmawissels en draaiknoppen terug naar je synth.
   De midi zelf loopt in host.js en blijft werken als dit venster dicht is. */
SWT.registreer({
    id: 'midi', naam: 'Midi', knop: 'Midi',
    uitleg: 'Speel de studio met je eigen keyboard of synth, neem op naar een pad of een midi-bestand, en stuur klankwissels terug',
    open(host) {
        const M = SWT.midi;
        const k = host.kast({ id: 'midi', model: 'Midi', naar: 'Je eigen keyboard of synth in de studio: aansluiten, spelen, opnemen', breedte: 1100 });
        const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster'; k.plaat.appendChild(rooster);

        // ---- 1 aansluiting ----
        const a = host.module(rooster, { id: 'aansl', nr: '1', naam: 'Aansluiting', uitleg: 'Werkt in Chrome en Edge. De eerste keer vraagt de browser of de studio midi-apparaten mag gebruiken: klik op Toestaan.' });
        const status = document.createElement('p'); status.className = 'swtstatus'; a.appendChild(status);
        const r1 = host.rij(a, 'Midi in');
        const selIn = document.createElement('select'); selIn.title = 'Waar de noten vandaan komen. Alle ingangen is meestal goed.'; r1.appendChild(selIn);
        const lampIn = document.createElement('i'); lampIn.className = 'swtlamp'; lampIn.title = 'Knippert bij elk bericht dat binnenkomt'; r1.appendChild(lampIn);
        const r2 = host.rij(a, 'Midi uit');
        const selUit = document.createElement('select'); selUit.title = 'Waar het schermklavier, de programmawissels en de knoppen hieronder heen gaan, bijvoorbeeld de MIDI OUT van je audio-interface naar je synth'; r2.appendChild(selUit);
        const lampUit = document.createElement('i'); lampUit.className = 'swtlamp'; r2.appendChild(lampUit);
        const r3 = host.rij(a, 'Kanaal');
        const kanalen = [['-1', 'alle']]; for (let i = 1; i <= 16; i++) kanalen.push([String(i - 1), String(i)]);
        host.keuze(r3, kanalen, M.kanaal, v => { M.kanaal = parseInt(v, 10); }, 'Op welk midikanaal geluisterd en gestuurd wordt. Alle is goed als je één keyboard hebt');
        const aanKnop = document.createElement('button'); aanKnop.className = 'mini'; aanKnop.textContent = 'Midi aanzetten'; r3.appendChild(aanKnop);
        aanKnop.onclick = () => M.start();
        const zoek = document.createElement('button'); zoek.className = 'mini'; zoek.textContent = 'Opnieuw zoeken'; zoek.title = 'Net een kabel ingestoken of een apparaat aangezet? Dan hier opnieuw zoeken'; r3.appendChild(zoek);
        zoek.onclick = async () => { if (!M.toegang) await M.start(); M._koppel(); vul(); };
        // usb-serieel: de OpenTheremin V4.5 rechtstreeks aan de computer (usb-c), zonder audio-interface (Anne, 11-11-2026)
        const r4 = host.rij(a, 'USB-serieel');
        const selBaud = document.createElement('select'); selBaud.title = 'Een instrument dat midi over zijn eigen usb-kabel stuurt, zoals de OpenTheremin V4.5: geen audio-interface nodig. De midi-firmware van de OpenTheremin zendt over usb op 115200 bps (standaard); 31250 bps alleen als de firmware op een DIN-midiplug is gezet.';
        [['115200', 'OpenTheremin, usb, standaard (115200 bps)'], ['31250', 'OpenTheremin, DIN-instelling (31250 bps)']].forEach(([v, t]) => selBaud.add(new Option(t, v))); selBaud.value = String(M.serieel.baud); r4.appendChild(selBaud);
        const serKnop = document.createElement('button'); serKnop.className = 'mini'; serKnop.textContent = 'Verbinden'; serKnop.title = 'De browser vraagt welke seriële poort: kies die van de OpenTheremin'; r4.appendChild(serKnop);
        const lampSer = document.createElement('i'); lampSer.className = 'swtlamp'; lampSer.title = 'Aan zolang de seriële poort open is'; r4.appendChild(lampSer);
        const serInfo = document.createElement('span'); serInfo.className = 'swtklein'; r4.appendChild(serInfo);
        serKnop.onclick = () => M.serieel.poort ? M.stopSerieel() : M.startSerieel(parseInt(selBaud.value, 10));

        const vul = () => {
            const ins = M.ingangen(), uits = M.uitgangen();
            selIn.innerHTML = ''; selIn.add(new Option('alle ingangen', 'alle')); ins.forEach(p => selIn.add(new Option(p.name, p.id))); selIn.value = M.inPoortId;
            selUit.innerHTML = ''; selUit.add(new Option('(geen)', '')); uits.forEach(p => selUit.add(new Option(p.name, p.id))); selUit.value = M.uitPoortId || '';
            lampIn.classList.toggle('aan', ins.length > 0); lampUit.classList.toggle('aan', !!M.uitPoort);
            aanKnop.hidden = !!M.toegang;
            const S = M.serieel; lampSer.classList.toggle('aan', S.status === 'aan'); serKnop.textContent = S.poort ? 'Verbreken' : 'Verbinden';
            serInfo.textContent = S.status === 'fout' ? S.fout : S.status === 'aan' ? 'Open op ' + S.baud + ' bps, ' + S.berichten + ' berichten' : 'OpenTheremin aan de usb-c: kies de snelheid en klik op Verbinden';
            if (M.status === 'fout') { status.className = 'swtstatus fout'; status.textContent = M.fout; }
            else if (!M.toegang) { status.className = 'swtstatus'; status.textContent = 'Midi staat nog uit. Klik op Midi aanzetten, en daarna in de browser op Toestaan.'; }
            else if (!ins.length) { status.className = 'swtstatus fout'; status.innerHTML = ''; status.textContent = 'Midi staat aan, maar Windows geeft geen enkel midi-apparaat door. Kijk: zit de usb-kabel van je audio-interface erin, staat er geen ander muziekprogramma open dat de midi bezet houdt, en zit de MIDI OUT van je synth in de MIDI IN van de interface? Klik daarna op Opnieuw zoeken.'; }
            else { status.className = 'swtstatus goed'; status.textContent = 'Gevonden: ' + ins.map(p => p.name).join(', ') + '. Speel een toets, dan knippert het lampje.'; }
        };
        selIn.onchange = () => M.zetIn(selIn.value);
        selUit.onchange = () => M.zetUit(selUit.value);
        const afMeld = M.opVerandering(vul);
        vul();
        if (!M.toegang) M.start();

        // ---- 2 bestemming ----
        const b = host.module(rooster, { id: 'best', nr: '2', naam: 'Waar gaan de noten heen', uitleg: 'Automatisch speelt het instrument dat open staat. Staat er niets open, dan opent de Stemkast.' });
        const rb = host.rij(b, 'Naar');
        host.keuze(rb, M.BESTEMMINGEN, M.bestemming, v => { M.allesUit(); M.bestemming = v; try { localStorage.setItem('swt-midi-naar', v); } catch (e) {} }, 'Welk instrument je keyboard bespeelt');
        const rb2 = host.rij(b, 'Pedaal');
        const ped = document.createElement('span'); ped.className = 'swtklein'; ped.textContent = 'Sustainpedaal (controller 64) houdt noten vast. Pitchbend en modulatie gaan naar de Stemkast.'; rb2.appendChild(ped);
        const rb3 = host.rij(b, 'Stil');
        const stil = document.createElement('button'); stil.className = 'mini'; stil.textContent = 'Alles stil'; stil.title = 'Blijft er een noot hangen? Dit zet alles uit, hier en op je synth';
        stil.onclick = () => { M.allesUit(); for (let c = 0; c < 16; c++) { M.stuur([0xb0 | c, 123, 0]); M.stuur([0xb0 | c, 120, 0]); } }; rb3.appendChild(stil);

        // ---- 3 klavier ----
        const kl = host.module(rooster, { id: 'klav', nr: '3', naam: 'Klavier', breed: true, uitleg: 'Toetsen die je op je keyboard indrukt lichten hier op. Met de muis spelen kan ook: dat gaat naar de bestemming en naar Midi uit.' });
        const klavier = document.createElement('div'); klavier.className = 'swtklavier'; kl.appendChild(klavier);
        const toetsen = {};
        const LAAG = 36, HOOG = 96;
        for (let n = LAAG; n <= HOOG; n++) {
            const zwart = [1, 3, 6, 8, 10].includes(n % 12);
            const t = document.createElement('div'); t.className = 'swttoets' + (zwart ? ' zwart' : ''); t.dataset.noot = n;
            if (n % 12 === 0) { const s = document.createElement('span'); s.textContent = host.nootNaam(n); t.appendChild(s); }
            klavier.appendChild(t); toetsen[n] = t;
        }
        let muis = null;
        const muisAan = (n) => { muis = n; M.verwerk({ soort: 'aan', noot: n, kracht: 0.8, bron: 'scherm' }); M.stuur([0x90 | Math.max(0, M.kanaal), n, 100]); };
        const muisUit = () => { if (muis === null) return; const n = muis; muis = null; M.verwerk({ soort: 'uit', noot: n, bron: 'scherm' }); M.stuur([0x80 | Math.max(0, M.kanaal), n, 0]); };
        klavier.addEventListener('pointerdown', e => { const t = e.target.closest('.swttoets'); if (!t) return; e.preventDefault(); klavier.setPointerCapture(e.pointerId); muisAan(+t.dataset.noot); });
        klavier.addEventListener('pointermove', e => { if (muis === null) return; const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest && el.closest('.swttoets'); if (t && +t.dataset.noot !== muis) { muisUit(); muisAan(+t.dataset.noot); } });
        klavier.addEventListener('pointerup', muisUit); klavier.addEventListener('pointercancel', muisUit);

        // ---- 4 opnemen ----
        const o = host.module(rooster, { id: 'op', nr: '4', naam: 'Opnemen', breed: true, uitleg: 'Neemt de noten op die je speelt, op het tempo van de studio. Daarna naar de pianorol van een pad, of als midi-bestand voor een ander programma.' });
        const ro = host.rij(o);
        const rol = document.createElement('canvas'); rol.className = 'swtrol'; rol.width = 1000; rol.height = 110; o.insertBefore(rol, ro);
        const opKnop = document.createElement('button'); opKnop.className = 'mini opneem'; opKnop.textContent = '● Opnemen'; ro.appendChild(opKnop);
        const naarPadKnop = document.createElement('button'); naarPadKnop.className = 'mini'; naarPadKnop.textContent = 'Naar pianorol van pad'; naarPadKnop.disabled = true; naarPadKnop.title = 'Zet de opgenomen noten in de pianorol van het gekozen pad; dat pad speelt ze dan met zijn eigen geluid'; ro.appendChild(naarPadKnop);
        const midKnop = document.createElement('button'); midKnop.className = 'mini'; midKnop.textContent = 'Download .mid'; midKnop.disabled = true; midKnop.title = 'Een midi-bestand dat elk muziekprogramma kan openen'; ro.appendChild(midKnop);
        const terugKnop = document.createElement('button'); terugKnop.className = 'mini'; terugKnop.textContent = 'Terugspelen'; terugKnop.disabled = true; terugKnop.title = 'Speelt de opname af op de bestemming, en via Midi uit op je synth'; ro.appendChild(terugKnop);
        const opInfo = document.createElement('span'); opInfo.className = 'swtklein'; ro.appendChild(opInfo);
        let laatsteOpname = null;
        opKnop.onclick = () => {
            if (M.opname) {
                laatsteOpname = M.stopOpname(); opKnop.textContent = '● Opnemen'; opKnop.classList.remove('aan');
                const n = laatsteOpname.noten.length;
                opInfo.textContent = n ? n + ' noten, ' + (laatsteOpname.eind - laatsteOpname.start).toFixed(1) + ' s' : 'Geen noten opgenomen.';
                [naarPadKnop, midKnop, terugKnop].forEach(x => x.disabled = !n);
            } else {
                host.klok(); M.startOpname(); opKnop.textContent = '■ Stop'; opKnop.classList.add('aan'); opInfo.textContent = 'Opname loopt, speel maar.';
            }
        };
        const t0Van = (op) => { const T = host.slagDuur() / 4; const eerste = op.noten.length ? op.noten[0].t : op.start; return op.start + Math.floor((eerste - op.start) / T) * T; };
        naarPadKnop.onclick = () => {
            if (!laatsteOpname) return; const j = host.notenNaarPad(laatsteOpname.noten, t0Van(laatsteOpname), 60);
            opInfo.textContent = j < 0 ? 'Er is nog geen pad met geluid. Neem eerst iets op een pad op, of zet er een geluid op.' : 'De noten staan in de pianorol van pad ' + (j + 1) + '. Ten opzichte van C4: hoger is hoger.';
        };
        midKnop.onclick = () => { if (!laatsteOpname) return; const naam = 'midi ' + new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '.'); host.download(host.midiBestand(laatsteOpname.noten, t0Van(laatsteOpname), naam), naam + '.mid', 'audio/midi'); };
        terugKnop.onclick = () => {
            if (!laatsteOpname) return; const t0 = t0Van(laatsteOpname); const nu = performance.now();
            laatsteOpname.noten.forEach(n => {
                const a = (n.t - t0) * 1000, d = Math.max(30, n.duur * 1000);
                setTimeout(() => { M.verwerk({ soort: 'aan', noot: n.noot, kracht: n.kracht }); M.stuur([0x90 | Math.max(0, M.kanaal), n.noot, Math.round(n.kracht * 127)]); }, a);
                setTimeout(() => { M.verwerk({ soort: 'uit', noot: n.noot }); M.stuur([0x80 | Math.max(0, M.kanaal), n.noot, 0]); }, a + d);
            });
        };

        // ---- 5 je synth op afstand ----
        const s = host.module(rooster, { id: 'afst', nr: '5', naam: 'Je synth op afstand', uitleg: 'Stuurt via Midi uit een programmawissel en draaiknoppen naar je synth. Op de synth moet het ontvangen van programmawissels en controllers aanstaan (meestal in het menu MIDI of GLOBAL).' });
        const rs = host.rij(s, 'Programma');
        const prog = document.createElement('input'); prog.type = 'number'; prog.min = 1; prog.max = 128; prog.value = 1; prog.className = 'swtgetal'; rs.appendChild(prog);
        const stuurProg = () => { const p = Math.max(1, Math.min(128, parseInt(prog.value, 10) || 1)); prog.value = p; const ok = M.stuur([0xc0 | Math.max(0, M.kanaal), p - 1]); progInfo.textContent = ok ? 'Programma ' + p + ' verstuurd.' : 'Geen Midi uit gekozen.'; };
        [['-1', -1], ['Stuur', 0], ['+1', 1]].forEach(([t, d]) => { const x = document.createElement('button'); x.className = 'mini'; x.textContent = t; x.onclick = () => { prog.value = (parseInt(prog.value, 10) || 1) + d; stuurProg(); }; rs.appendChild(x); });
        const progInfo = document.createElement('span'); progInfo.className = 'swtklein'; rs.appendChild(progInfo);
        const rc = host.rij(s, 'Knoppen');
        // Standaard controllernummers (General MIDI en de gangbare synth-nummers). Kloppen ze niet voor
        // jouw synth, draai dan aan de knop op de synth: de monitor hieronder laat zien welk nummer hij stuurt.
        [[74, 'Cutoff', 64], [71, 'Resonantie', 0], [73, 'Aanzet', 0], [72, 'Loslaten', 32], [1, 'Modulatie', 0], [7, 'Volume', 100]].forEach(([cc, naam, w]) => {
            host.knopje(rc, naam, 0, 127, 1, w, v => M.stuur([0xb0 | Math.max(0, M.kanaal), cc, Math.round(v)]), '', 'Controller ' + cc);
        });

        // ---- 6 monitor ----
        const mo = host.module(rooster, { id: 'mon', nr: '6', naam: 'Wat er binnenkomt', uitleg: 'Elk bericht in gewone woorden. Draai je aan een knop op je synth, dan zie je hier welk controllernummer hij stuurt.' });
        const log = document.createElement('div'); log.className = 'swtlog'; mo.appendChild(log);
        const regels = [];
        const zeg = (r) => { regels.push(r); if (regels.length > 120) regels.shift(); log.textContent = regels.join('\n'); log.scrollTop = log.scrollHeight; };
        const flits = (el) => { el.classList.add('flits'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('flits'), 90); };
        const af = M.luister(e => {
            if (e.bron !== 'scherm') flits(lampIn);
            const tijd = new Date().toLocaleTimeString('nl-NL');
            const w = { aan: () => 'noot aan  ' + host.nootNaam(e.noot) + '  kracht ' + Math.round(e.kracht * 127), uit: () => 'noot uit  ' + host.nootNaam(e.noot), cc: () => 'controller ' + e.cc + ' = ' + e.waarde, programma: () => 'programma ' + (e.programma + 1), buiging: () => 'pitchbend ' + e.buiging.toFixed(2), druk: () => 'aftertouch ' + e.waarde }[e.soort];
            if (w) zeg(tijd + (e.kanaal ? '  kan ' + e.kanaal : '  scherm') + '  ' + w());
            if (e.soort === 'aan' && toetsen[e.noot]) toetsen[e.noot].classList.add('in');
            if (e.soort === 'uit' && toetsen[e.noot]) toetsen[e.noot].classList.remove('in');
        });

        // ---- de rol tekenen ----
        const rg = rol.getContext('2d'); let loop = null;
        const teken = () => {
            const W = rol.width, H = rol.height; const c = ctx; if (!c) { loop = requestAnimationFrame(teken); return; }
            const nu = c.currentTime, venster = host.slagDuur() * 4 * 8;
            rg.fillStyle = '#f3ead6'; rg.fillRect(0, 0, W, H);
            const maat = host.slagDuur() * 4;
            for (let m = 0; m <= 8; m++) { const tt = Math.ceil((nu - venster) / maat) * maat + m * maat; const x = (tt - (nu - venster)) / venster * W; rg.strokeStyle = 'rgba(59,42,30,.28)'; rg.beginPath(); rg.moveTo(Math.round(x) + 0.5, 0); rg.lineTo(Math.round(x) + 0.5, H); rg.stroke(); }
            const bron = M.opname ? M.laatste.filter(n => n.t >= M.opname.start) : M.laatste;
            bron.forEach(n => {
                if (n.t < nu - venster - 4) return;
                const x = W - (nu - n.t) / venster * W; const d = n.duur || (nu - n.t); const w = Math.max(3, d / venster * W);
                const y = H - ((n.noot - 30) / 72) * H;
                rg.fillStyle = M.opname ? '#c8412d' : '#9a5b41'; rg.fillRect(x, Math.max(2, Math.min(H - 6, y)), w, 5);
            });
            rg.fillStyle = '#5a4a2c'; rg.font = '11px "Segoe UI", Helvetica, Arial'; rg.fillText((M.opname ? 'OPNAME LOOPT · ' : '') + 'de laatste 8 maten', 8, 14);
            loop = requestAnimationFrame(teken);
        };
        loop = requestAnimationFrame(teken);

        const voet = document.createElement('div'); voet.className = 'plaatvoet';
        voet.innerHTML = '<span class="uitleg">Midi blijft aan als je dit venster sluit. Je kunt dus de Stemkast, de Ciani-kast of de Gitaarsolo openen en daar gewoon op je keyboard spelen. Het geluid van je synth zelf komt via een audiokabel in je audio-interface; zet daar direct monitoring aan om het te horen.</span>';
        k.plaat.appendChild(voet);

        host.sluitBij('midi', k, () => { cancelAnimationFrame(loop); af(); afMeld(); });
        try { const v = localStorage.getItem('swt-midi-naar'); if (v) { M.bestemming = v; b.querySelector('select').value = v; } } catch (e) {}
        return { vul };
    }
});
