'use strict';
/* Het paneel van de DAW: transportbalk, bibliotheek, tijdlijn met sporen, mengpaneel
   en de notenbewerker. Alles wat klinkt doet de motor (motor.js); dit tekent en bedient.

   Werkwijze, zoals in elke DAW:
   - Sleep een geluid, patroon of nieuwe melodie uit de bibliotheek naar de tijdlijn.
     Een geluid wordt meteen op een muzikale lengte gezet (rekken, toonhoogte blijft).
   - Clips schuif je met de muis, ze vallen op de maat (raster). Rechtsonder trek je ze langer.
   - Dubbelklik op een melodie of patroon om hem te bewerken.
   - Spatie speelt en stopt, zolang de tijdlijn het laatst is aangeklikt. */
(function () {
    const D = SWT.daw, T = SWT.theorie;
    let pxTel = 26;                 // pixels per tel
    let gekozenClip = null, gekozenSpoor = null, dawFocus = false;
    const $ = (s, r) => (r || document).querySelector(s);
    const el = (tag, klas, tekst) => { const e = document.createElement(tag); if (klas) e.className = klas; if (tekst !== undefined) e.textContent = tekst; return e; };
    const knop = (tekst, titel, doe, klas) => { const b = el('button', 'mini ' + (klas || ''), tekst); b.title = titel || ''; b.onclick = doe; return b; };

    function bouw() {
        const doel = document.querySelector('.werkvlak'); if (!doel || document.getElementById('daw')) return;
        const sec = el('section', 'daw'); sec.id = 'daw';
        doel.parentNode.insertBefore(sec, doel);
        sec.addEventListener('pointerdown', () => { dawFocus = true; }, true);
        document.addEventListener('pointerdown', (e) => { if (!sec.contains(e.target)) dawFocus = false; }, true);

        // ---------------------------------------------------------------- transport
        const tr = el('div', 'dawtransport');
        const titel = el('div', 'dawtitel'); titel.innerHTML = '<span class="naam"></span><span class="sub">Spijker-studio &middot; arrangement</span>'; tr.appendChild(titel);
        const naamVeld = titel.querySelector('.naam'); naamVeld.contentEditable = 'true'; naamVeld.spellcheck = false; naamVeld.title = 'De naam van je nummer. Klik om te veranderen';
        naamVeld.addEventListener('input', () => { D.project.naam = naamVeld.textContent.trim() || 'Mijn nummer'; D.bewaar(); });
        const knoppen = el('div', 'dawknoppen');
        const kBegin = knop('⏮', 'Naar het begin', () => D.naarBegin(), 'groot');
        const kSpeel = knop('▶', 'Afspelen of pauze (spatie)', () => D.speelt ? D.stop() : D.speel(), 'groot speel');
        const kStop = knop('■', 'Stoppen en naar het begin', () => { D.stop(); D.zetPositie(0); }, 'groot');
        const kOp = knop('●', 'Opnemen: speel op je keyboard (plugin Midi) of op het schermklavier van de Stemkast. De noten komen op het gekozen melodiespoor, op de maat gezet', () => { if (D.neemtOp) D.stopOpname(); else { const s = D.spoor(gekozenSpoor); const sp = s && s.soort === 'noten' ? s : D.project.sporen.find(x => x.soort === 'noten') || D.nieuwSpoor('noten'); gekozenSpoor = sp.id; D.startOpname(sp.id); } }, 'groot opneem');
        const kLus = knop('Lus', 'Herhaal een stuk. Trek met ingedrukte Shift over de maatbalk om het stuk te kiezen', () => { D.project.lus.aan = !D.project.lus.aan; D.bewaar(); toonTransport(); tekenLiniaal(); });
        const kMet = knop('Klik', 'Metronoom: een tik op elke tel, de eerste van de maat hoger', () => { D.project.metronoom = !D.project.metronoom; D.bewaar(); toonTransport(); });
        [kBegin, kSpeel, kStop, kOp, kLus, kMet].forEach(b => knoppen.appendChild(b));
        tr.appendChild(knoppen);
        const teller = el('div', 'dawteller'); teller.innerHTML = '<b class="maat">1</b><span>.</span><b class="tel">1</b><i>maat . tel</i>'; teller.title = 'Waar je bent in het nummer'; tr.appendChild(teller);
        const tempo = el('label', 'dawveld'); tempo.innerHTML = '<span>Tempo</span>'; const tempoIn = el('input'); tempoIn.type = 'number'; tempoIn.min = 40; tempoIn.max = 220; tempoIn.title = 'Slagen per minuut. Geldt voor de hele studio'; tempo.appendChild(tempoIn); tr.appendChild(tempo);
        tempoIn.onchange = () => { const v = Math.max(40, Math.min(220, +tempoIn.value || 100)); tempoIn.value = v; const veld = document.getElementById('bpm'); if (veld) { veld.value = v; veld.dispatchEvent(new Event('input', { bubbles: true })); veld.dispatchEvent(new Event('change', { bubbles: true })); } else bpm = v; };
        { const bv = document.getElementById('bpm'); if (bv) bv.addEventListener('change', () => { tempoIn.value = bpm; }); }   // tempo elders veranderd: hier ook
        const sleutel = el('label', 'dawveld'); sleutel.innerHTML = '<span>Toonsoort</span>'; sleutel.title = 'De toonsoort van je nummer. De notenbewerker en de improvisator houden zich eraan, en de uitleg rekent ermee';
        const selGrond = el('select'); T.NAMEN.forEach((n, i) => selGrond.add(new Option(n, i)));
        const selLadder = el('select'); ['majeur', 'mineur', 'dorisch', 'mixolydisch'].forEach(l => selLadder.add(new Option(l, l)));
        selGrond.onchange = selLadder.onchange = () => { D.project.toonsoort = { grond: +selGrond.value, ladder: selLadder.value }; D.bewaar(); zegTheorie(); };
        sleutel.appendChild(selGrond); sleutel.appendChild(selLadder);
        sleutel.appendChild(knop('Raad', 'Raad de toonsoort uit de noten in je nummer', () => { const alle = []; D.project.sporen.forEach(s => s.clips.forEach(c => (c.noten || []).forEach(n => alle.push(n)))); const r = T.raadToonsoort(alle); if (r) { D.project.toonsoort = { grond: r.grond, ladder: r.ladder }; D.bewaar(); toonTransport(); zegTheorie('Op het gehoor: ' + r.naam + '. ' + T.LADDERS[r.ladder].uitleg); } else zegTheorie('Er zijn nog geen noten om naar te luisteren.'); }));
        tr.appendChild(sleutel);
        const rasterL = el('label', 'dawveld'); rasterL.innerHTML = '<span>Raster</span>'; const selRaster = el('select'); [['4', 'maat'], ['1', 'tel'], ['0.5', 'achtste'], ['0.25', 'zestiende']].forEach(([v, t]) => selRaster.add(new Option(t, v))); selRaster.title = 'Waar clips op vallen als je ze schuift'; selRaster.onchange = () => { D.project.raster = +selRaster.value; D.bewaar(); }; rasterL.appendChild(selRaster); tr.appendChild(rasterL);
        const kRek = knop('Op de maat', 'Een geluid dat je op de tijdlijn zet, wordt meteen op een muzikale lengte gezet (een halve tel, 1, 2, 4, 8 tellen ...). De toonhoogte blijft gelijk', () => { D.project.rekken = !D.project.rekken; D.bewaar(); toonTransport(); });
        tr.appendChild(kRek);
        const menu = el('div', 'dawmenu');
        menu.appendChild(knop('Nieuw', 'Een leeg nummer. Je geluiden en patronen blijven', () => { if (confirm('Een nieuw, leeg nummer beginnen? Het huidige arrangement gaat weg.')) { D.nieuw(); } }));
        menu.appendChild(knop('Bewaar', 'Download alles als één bestand: de tijdlijn, de pads met hun geluid, de ritmes en het tempo', () => SWT.host.download(new TextEncoder().encode(D.alsBestand()), (D.project.naam || 'nummer') + '.swt.json', 'application/json')));
        menu.appendChild(knop('Open', 'Open een nummer dat je eerder bewaarde', () => { const i = el('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { if (!await invoerAlles(i.files[0])) zegTheorie('Dat bestand kon ik niet lezen als nummer.'); }; i.click(); }));
        menu.appendChild(knop('Wav', 'Het hele nummer als geluidsbestand. Het speelt één keer af en wordt opgenomen zoals je het hoort', async (e) => { const b = e.currentTarget; const oud = b.textContent; try { const blob = await D.wav(p => { b.textContent = Math.round(p * 100) + '%'; }); const a = el('a'); a.href = URL.createObjectURL(blob); a.download = (D.project.naam || 'nummer') + '.wav'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) { zegTheorie(err.message); } b.textContent = oud; }));
        menu.appendChild(knop('Midi', 'Het hele nummer als midi-bestand, met elk spoor apart. Elk muziekprogramma kan het openen', () => SWT.host.download(D.midi(), (D.project.naam || 'nummer') + '.mid', 'audio/midi')));
        tr.appendChild(menu);
        sec.appendChild(tr);
        const theorie = el('div', 'dawtheorie'); theorie.innerHTML = '<b>Muziektheorie</b><span></span>'; sec.appendChild(theorie);

        // ---------------------------------------------------------------- hoofdvlak
        const vlak = el('div', 'dawvlak'); sec.appendChild(vlak);
        const bieb = el('aside', 'dawbieb'); vlak.appendChild(bieb);
        const tl = el('div', 'dawtijdlijn'); vlak.appendChild(tl);
        const lin = el('div', 'dawliniaal'); const linKop = el('div', 'dawspoorkop dawhoek'); linKop.textContent = 'Sporen';
        const linBaan = el('div', 'dawbaan dawlinbaan'); lin.appendChild(linKop); lin.appendChild(linBaan); tl.appendChild(lin);
        const sporenEl = el('div', 'dawsporen'); tl.appendChild(sporenEl);
        const kop = el('div', 'dawkopnaald'); tl.appendChild(kop);
        const leeg = el('div', 'dawleeg'); leeg.innerHTML = 'Sleep een geluid, patroon of melodie hierheen.<br>Of begin met een spoor: '; tl.appendChild(leeg);
        ['audio', 'patroon', 'noten'].forEach(s => leeg.appendChild(knop({ audio: '+ Geluid', patroon: '+ Patroon', noten: '+ Melodie' }[s], '', () => { const sp = D.nieuwSpoor(s, s === 'patroon' ? { groep: Math.max(0, groepen.length ? 0 : nieuweGroep('Ritme')) } : {}); gekozenSpoor = sp.id; })));
        const zoom = el('div', 'dawzoom'); zoom.appendChild(knop('−', 'Uitzoomen', () => { pxTel = Math.max(8, pxTel / 1.3); tekenAlles(); })); zoom.appendChild(knop('+', 'Inzoomen', () => { pxTel = Math.min(90, pxTel * 1.3); tekenAlles(); })); tl.appendChild(zoom);

        // ---------------------------------------------------------------- mengpaneel
        const mix = el('details', 'dawmix'); mix.open = true; mix.innerHTML = '<summary>Mengpaneel</summary>'; sec.appendChild(mix);
        const mixRij = el('div', 'dawmixrij'); mix.appendChild(mixRij);

        // ---------------------------------------------------------------- bibliotheek
        function vulBieb() {
            bieb.innerHTML = '';
            const blok = (titel, uitleg) => { const d = el('details', 'dawbiebblok'); d.open = true; const s = el('summary', '', titel); s.title = uitleg; d.appendChild(s); bieb.appendChild(d); return d; };
            const g = blok('Geluiden', 'Je pads. Sleep er een naar de tijdlijn');
            pads.forEach((p, i) => { if (!p.buffer) return; const it = el('div', 'dawitem'); it.draggable = true; it.innerHTML = '<i style="background:' + (p.groep !== undefined && p.groep !== null && groepen[p.groep] ? groepen[p.groep].kleur : '#8f8c84') + '"></i><span></span><em></em>'; it.querySelector('span').textContent = p.naam || ('pad ' + (i + 1)); it.querySelector('em').textContent = (p.buffer.duration / slagDuur()).toFixed(1).replace('.', ',') + ' t'; it.title = 'Sleep naar de tijdlijn. Dubbelklik om te horen'; it.ondragstart = (e) => e.dataTransfer.setData('text/swt', JSON.stringify({ soort: 'audio', pad: i })); it.ondblclick = () => speel(i); g.appendChild(it); });
            if (!g.querySelector('.dawitem')) g.appendChild(el('p', 'dawbiebleeg', 'Nog geen geluiden. Neem iets op in een pad hieronder, of laad een geluid.'));
            const pt = blok('Patronen', 'De ritmes uit de Spijker-sequencer, per groep en vakje');
            groepen.forEach((gr, n) => { const rs = ritmesVan(gr); const vakken = new Set([gr.ritmeVak || 'A'].concat(Object.keys(rs).filter(v => rs[v] && ritmeHeeftIets({ ritme: rs[v] })))); [...vakken].sort().forEach(v => { const it = el('div', 'dawitem'); it.draggable = true; it.innerHTML = '<i style="background:' + gr.kleur + '"></i><span></span><em></em>'; it.querySelector('span').textContent = gr.naam + ' ' + v; const r = v === (gr.ritmeVak || 'A') ? ritmeVan(gr) : rs[v]; it.querySelector('em').textContent = ((r && r.maten) || 1) + ' m'; it.ondragstart = (e) => e.dataTransfer.setData('text/swt', JSON.stringify({ soort: 'patroon', groep: n, vak: v })); pt.appendChild(it); }); });
            pt.appendChild(knop('Spijker-sequencer openen', 'Maak of bewerk ritmes', () => SWT.openPlugin('spijker')));
            const nm = blok('Melodie', 'Een lege notenclip, of een akkoordenschema in je toonsoort');
            const nieuwM = el('div', 'dawitem'); nieuwM.draggable = true; nieuwM.innerHTML = '<i style="background:#2f6fb5"></i><span>Lege melodie</span><em>4 m</em>'; nieuwM.ondragstart = (e) => e.dataTransfer.setData('text/swt', JSON.stringify({ soort: 'noten', schema: null })); nm.appendChild(nieuwM);
            [['I V vi IV', [0, 4, 5, 3], 'Het bekendste schema van de popmuziek'], ['i VI III VII', [0, 5, 2, 6], 'Mineur, episch en open'], ['I IV V I', [0, 3, 4, 0], 'Thuis, weg, spanning, thuis: de basis van blues en rock']].forEach(([naam, trappen, uitleg]) => { const it = el('div', 'dawitem'); it.draggable = true; it.innerHTML = '<i style="background:#8a5fb0"></i><span>Akkoorden ' + naam + '</span><em>4 m</em>'; it.title = uitleg + '. Wordt in jouw toonsoort gezet'; it.ondragstart = (e) => e.dataTransfer.setData('text/swt', JSON.stringify({ soort: 'noten', schema: trappen })); nm.appendChild(it); });
        }

        // ---------------------------------------------------------------- tijdlijn tekenen
        const breedte = () => Math.max(64, Math.ceil((D.lengte() + 16) / 4) * 4);
        function tekenLiniaal() {
            linBaan.innerHTML = ''; const n = breedte(); linBaan.style.width = n * pxTel + 'px';
            for (let m = 0; m < n / 4; m++) { const s = el('span', 'dawmaat', String(m + 1)); s.style.left = m * 4 * pxTel + 'px'; linBaan.appendChild(s); }
            const l = D.project.lus; if (l.tot > l.van) { const b = el('div', 'dawlus' + (l.aan ? ' aan' : '')); b.style.left = l.van * pxTel + 'px'; b.style.width = (l.tot - l.van) * pxTel + 'px'; b.title = 'De lus: maat ' + (l.van / 4 + 1) + ' tot ' + (l.tot / 4 + 1); linBaan.appendChild(b); }
        }
        let lusSleep = null;
        linBaan.addEventListener('pointerdown', (e) => { const r = linBaan.getBoundingClientRect(); const tel = Math.max(0, (e.clientX - r.left) / pxTel); if (e.shiftKey) { lusSleep = Math.floor(tel / 4) * 4; D.project.lus = { aan: true, van: lusSleep, tot: lusSleep + 4 }; linBaan.setPointerCapture(e.pointerId); tekenLiniaal(); toonTransport(); } else D.zetPositie(D.opRaster(tel)); });
        linBaan.addEventListener('pointermove', (e) => { if (lusSleep === null) return; const r = linBaan.getBoundingClientRect(); const tel = Math.max(0, (e.clientX - r.left) / pxTel); const b = Math.ceil(tel / 4) * 4; D.project.lus.van = Math.min(lusSleep, b - 4 >= lusSleep ? lusSleep : Math.floor(tel / 4) * 4); D.project.lus.tot = Math.max(lusSleep + 4, b); tekenLiniaal(); });
        linBaan.addEventListener('pointerup', () => { if (lusSleep !== null) { lusSleep = null; D.bewaar(); } });

        function tekenSporen() {
            sporenEl.innerHTML = ''; const n = breedte();
            leeg.hidden = D.project.sporen.length > 0;
            D.project.sporen.forEach(s => {
                const rij = el('div', 'dawspoor' + (gekozenSpoor === s.id ? ' gekozen' : '')); rij.dataset.id = s.id;
                const kopje = el('div', 'dawspoorkop'); kopje.style.setProperty('--sk', s.kleur);
                const nm = el('span', 'dawspoornaam', s.naam); nm.contentEditable = 'true'; nm.spellcheck = false; nm.title = 'Klik om de naam te veranderen'; nm.onblur = () => { s.naam = nm.textContent.trim() || s.naam; D.bewaar(); tekenMix(); }; kopje.appendChild(nm);
                const sub = el('div', 'dawspoorsub');
                sub.appendChild(el('em', '', { audio: 'geluid', patroon: 'patroon', noten: 'melodie' }[s.soort]));
                const m = knop('M', 'Stil (mute)', () => { D.zetSpoor(s.id, { mute: !s.mute }); tekenSporen(); }, s.mute ? 'aan' : ''); const so = knop('S', 'Alleen dit spoor (solo)', () => { D.zetSpoor(s.id, { solo: !s.solo }); D.project.sporen.forEach(x => D._zetBus(x)); tekenSporen(); }, s.solo ? 'aan solo' : '');
                sub.appendChild(m); sub.appendChild(so);
                if (s.soort === 'noten') { const se = el('select'); se.title = 'Welk instrument deze melodie speelt'; se.add(new Option('Stemkast', 'stemkast'));
                    if (SWT.orkestInstrumenten) { (SWT.orkestGroepen || []).forEach(gr => { const og = document.createElement('optgroup'); og.label = 'Orkest: ' + gr; Object.values(SWT.orkestInstrumenten).filter(x => x.groep === gr).forEach(x => og.appendChild(new Option(x.naam, 'orkest:' + x.id))); se.appendChild(og); }); }
                    const ogp = document.createElement('optgroup'); ogp.label = 'Pads'; pads.forEach((p, i) => { if (p.buffer) ogp.appendChild(new Option('Pad: ' + (p.naam || i + 1), 'pad' + i)); }); if (ogp.children.length) se.appendChild(ogp);
                    se.value = s.instrument === 'pad' ? 'pad' + s.pad : (String(s.instrument || '').startsWith('orkest:') ? s.instrument : 'stemkast'); if (se.selectedIndex < 0) se.value = 'stemkast';
                    se.onchange = () => { if (se.value === 'stemkast') D.zetSpoor(s.id, { instrument: 'stemkast' }); else if (se.value.startsWith('orkest:')) D.zetSpoor(s.id, { instrument: se.value }); else D.zetSpoor(s.id, { instrument: 'pad', pad: +se.value.slice(3) }); }; sub.appendChild(se); }
                if (s.soort === 'noten' && s.instrument !== 'pad' && !String(s.instrument || '').startsWith('orkest:') && SWT.stemkastKlanken) { const kl = el('select'); kl.title = 'De klank van de Stemkast op dit spoor. Elk spoor heeft zijn eigen Stemkast'; SWT.stemkastKlanken().forEach((p, i) => kl.add(new Option(p.naam, i))); kl.value = s.klank || 0; kl.onchange = () => D.zetSpoor(s.id, { klank: +kl.value }); sub.appendChild(kl); }
                if (s.soort === 'patroon') { const se = el('select'); se.title = 'Welke groep van de Spijker-sequencer dit spoor speelt'; groepen.forEach((g, i) => se.add(new Option(g.naam, i))); se.value = s.groep; se.onchange = () => D.zetSpoor(s.id, { groep: +se.value }); sub.appendChild(se); }
                sub.appendChild(knop('×', 'Spoor weg', () => { if (confirm('Spoor ' + s.naam + ' weghalen?')) D.wisSpoor(s.id); }));
                kopje.appendChild(sub); kopje.onclick = () => { gekozenSpoor = s.id; sporenEl.querySelectorAll('.dawspoor').forEach(x => x.classList.toggle('gekozen', x.dataset.id === s.id)); mixRij.querySelectorAll('.dawstrip').forEach(x => x.classList.toggle('gekozen', x.dataset.id === s.id)); tekenKanaal(); };
                rij.appendChild(kopje);
                const baan = el('div', 'dawbaan'); baan.style.width = n * pxTel + 'px'; rij.appendChild(baan);
                for (let mm = 0; mm < n / 4; mm++) { const st = el('i', 'dawmaatlijn'); st.style.left = mm * 4 * pxTel + 'px'; baan.appendChild(st); }
                s.clips.forEach(c => baan.appendChild(tekenClip(s, c)));
                baan.addEventListener('dragover', (e) => { e.preventDefault(); baan.classList.add('drop'); });
                baan.addEventListener('dragleave', () => baan.classList.remove('drop'));
                baan.addEventListener('drop', (e) => { e.preventDefault(); baan.classList.remove('drop'); const r = baan.getBoundingClientRect(); laat(e, (e.clientX - r.left) / pxTel, s); });
                baan.addEventListener('dblclick', (e) => { if (e.target !== baan && !e.target.classList.contains('dawmaatlijn')) return; if (s.soort !== 'noten') return; const r = baan.getBoundingClientRect(); const c = D.nieuweClip(s.id, { start: Math.floor((e.clientX - r.left) / pxTel / 4) * 4, lengte: 4, noten: [] }); openNoten(c.id); });
                sporenEl.appendChild(rij);
            });
            // onder de sporen: hierheen slepen maakt een nieuw spoor
            const nieuw = el('div', 'dawnieuwspoor', 'Sleep hierheen voor een nieuw spoor');
            nieuw.addEventListener('dragover', (e) => { e.preventDefault(); nieuw.classList.add('drop'); }); nieuw.addEventListener('dragleave', () => nieuw.classList.remove('drop'));
            nieuw.addEventListener('drop', (e) => { e.preventDefault(); nieuw.classList.remove('drop'); const r = sporenEl.getBoundingClientRect(); laat(e, Math.max(0, (e.clientX - r.left - 170) / pxTel), null); });
            sporenEl.appendChild(nieuw);
            // altijd zichtbaar: een spoor toevoegen, ook als er al sporen zijn
            const erbij = el('div', 'dawspoorerbij'); erbij.innerHTML = '<b>Spoor toevoegen</b>';
            const voeg = (tekst, titel, doe) => erbij.appendChild(knop(tekst, titel, doe));
            voeg('+ Geluid', 'Een leeg geluidsspoor. Sleep er daarna een geluid of pad op', () => { const sp = D.nieuwSpoor('audio', {}); gekozenSpoor = sp.id; tekenAlles(); });
            voeg('+ Melodie', 'Een melodiespoor met een eigen Stemkast. Dubbelklik op het spoor voor een nieuwe clip', () => { const sp = D.nieuwSpoor('noten', {}); gekozenSpoor = sp.id; const c = D.nieuweClip(sp.id, { start: 0, lengte: 16, noten: [], naam: 'Melodie' }); tekenAlles(); openNoten(c.id); });
            voeg('+ Patroon', 'Een ritmespoor uit de Spijker-sequencer', () => { const g = groepen.length ? 0 : nieuweGroep('Ritme'); const sp = D.nieuwSpoor('patroon', { groep: g, naam: groepen[g].naam, kleur: groepen[g].kleur }); gekozenSpoor = sp.id; D.nieuweClip(sp.id, { start: 0, lengte: 4, vak: groepen[g].ritmeVak || 'A', naam: groepen[g].naam + ' A' }); tekenAlles(); });
            const bestand = el('input'); bestand.type = 'file'; bestand.accept = 'audio/*,.wav,.mp3,.ogg,.m4a,.flac'; bestand.multiple = true; bestand.hidden = true; erbij.appendChild(bestand);
            voeg('+ Geluid uit bestand', 'Een wav, mp3 of ander geluidsbestand van je computer op een nieuw spoor zetten', () => bestand.click());
            bestand.onchange = async () => {
                for (const f of [...bestand.files]) {
                    try { const buf = await SWT.host.ctx().decodeAudioData(await f.arrayBuffer()); SWT.host.naarPad(buf, f.name.replace(/\.[^.]+$/, '')); }
                    catch (x) { zegTheorie('Dit bestand kon ik niet lezen: ' + f.name + '. Probeer een wav of mp3.'); }
                }
                bestand.value = '';
            };
            sporenEl.appendChild(erbij);
        }
        function laat(e, tel, s) {
            let d; try { d = JSON.parse(e.dataTransfer.getData('text/swt')); } catch (x) { return; }
            tel = Math.max(0, D.opRaster(tel));
            if (!s || s.soort !== d.soort || (d.soort === 'patroon' && s.groep !== d.groep)) s = D.nieuwSpoor(d.soort, d.soort === 'patroon' ? { groep: d.groep, naam: groepen[d.groep].naam, kleur: groepen[d.groep].kleur } : (d.soort === 'audio' ? { naam: pads[d.pad].naam || 'Geluid' } : {}));
            gekozenSpoor = s.id;
            if (d.soort === 'audio') { const c = D.voegGeluidToe(s.id, d.pad, tel); if (c) zegTheorie(c.gerekt ? 'Op de maat gezet: ' + (pads[d.pad].naam || 'het geluid') + ' duurt nu precies ' + String(c.lengte).replace('.', ',') + ' tel' + (c.lengte === 1 ? '' : 'len') + ', zonder dat de toonhoogte veranderde. Zo valt elke herhaling op de tel.' : (pads[d.pad].naam || 'Het geluid') + ' duurt ' + String(c.lengte).replace('.', ',') + ' tellen en valt op de tel.'); }
            if (d.soort === 'patroon') { const g = groepen[d.groep]; const r = d.vak === (g.ritmeVak || 'A') ? ritmeVan(g) : (ritmesVan(g)[d.vak] || { maten: 1 }); D.nieuweClip(s.id, { start: tel, lengte: 4 * (r.maten || 1), vak: d.vak, naam: g.naam + ' ' + d.vak }); }
            if (d.soort === 'noten') { const noten = []; if (d.schema) { const ak = T.akkoordenIn(D.project.toonsoort.grond, D.project.toonsoort.ladder); d.schema.forEach((tr, k) => { (ak[tr] || ak[0]).noten.forEach(n => noten.push({ t: k * 4, noot: n + 12, duur: 4, kracht: 0.7 })); }); } const c = D.nieuweClip(s.id, { start: tel, lengte: 16, noten, naam: d.schema ? 'Akkoorden' : 'Melodie' }); if (d.schema) { const ak = T.akkoordenIn(D.project.toonsoort.grond, D.project.toonsoort.ladder); zegTheorie('Akkoorden in ' + T.NAMEN[D.project.toonsoort.grond] + ' ' + D.project.toonsoort.ladder + ': ' + d.schema.map(t => ak[t].naam + ' (' + ak[t].roman + ')').join(', ') + '. Elke trap heeft een eigen rol: I is thuis, IV gaat weg, V wil terug.'); } else openNoten(c.id); }
        }
        function tekenClip(s, c) {
            const d = el('div', 'dawclip soort-' + s.soort + (gekozenClip === c.id ? ' gekozen' : '')); d.dataset.id = c.id;
            d.style.left = c.start * pxTel + 'px'; d.style.width = Math.max(6, c.lengte * pxTel - 2) + 'px'; d.style.setProperty('--ck', s.kleur);
            const nm = el('span', 'dawclipnaam', c.naam || ''); d.appendChild(nm);
            if (s.soort === 'audio' && typeof pads !== 'undefined' && pads[c.pad] && typeof ketenVan === 'function') {
                const k = ketenVan(pads[c.pad]);
                if (k.length) { const fx = el('span', 'dawclipfx', 'fx'); fx.title = 'Effect op dit geluid: ' + k.map(x => (typeof EFFECTEN !== 'undefined' && EFFECTEN[x] && EFFECTEN[x].label) || x).join(', ') + '. Rechtsklik, Effecten van dit geluid, om het te veranderen'; d.appendChild(fx); d.classList.add('metfx'); }
            }
            const cv = el('canvas', 'dawclipbeeld'); d.appendChild(cv);
            const greep = el('i', 'dawgreep'); greep.title = 'Langer of korter'; d.appendChild(greep);
            requestAnimationFrame(() => tekenClipBeeld(s, c, cv));
            // schuiven en rekken
            let sleep = null;
            d.addEventListener('pointerdown', (e) => {
                if (e.button === 2) return; e.stopPropagation(); gekozenClip = c.id; gekozenSpoor = s.id;
                sporenEl.querySelectorAll('.dawclip').forEach(x => x.classList.toggle('gekozen', x.dataset.id === c.id));
                sporenEl.querySelectorAll('.dawspoor').forEach(x => x.classList.toggle('gekozen', x.dataset.id === s.id)); tekenKanaal();
                // een geluid aanklikken: rechts bij Gekozen verschijnen de effecten van dat geluid
                if (s.soort === 'audio' && typeof pads !== 'undefined' && pads[c.pad] && pads[c.pad].buffer && typeof openFx === 'function') { gekozen = c.pad; try { openFx(c.pad); } catch (x) {} }
                d.setPointerCapture(e.pointerId);
                sleep = { x: e.clientX, start: c.start, lengte: c.lengte, rek: e.target === greep, kopie: e.altKey, bewogen: false };
            });
            d.addEventListener('pointermove', (e) => {
                if (!sleep) return; const dt = (e.clientX - sleep.x) / pxTel; if (Math.abs(e.clientX - sleep.x) > 3) sleep.bewogen = true; if (!sleep.bewogen) return;
                if (sleep.rek) { const r = D.project.raster || 1; c.lengte = Math.max(r, Math.round((sleep.lengte + dt) / r) * r); d.style.width = Math.max(6, c.lengte * pxTel - 2) + 'px'; }
                else { c.start = Math.max(0, D.opRaster(sleep.start + dt)); d.style.left = c.start * pxTel + 'px'; }
            });
            d.addEventListener('pointerup', () => { if (sleep && sleep.bewogen) { if (sleep.kopie) { const k = JSON.parse(JSON.stringify(c)); const oudStart = sleep.start; D.kopieerClip(c.id, c.start); c.start = oudStart; } D.bewaar(); tekenAlles(); } sleep = null; });
            const openClip = () => { if (s.soort === 'noten') openNoten(c.id); else if (s.soort === 'patroon') { SWT.openPlugin('spijker'); const sp = SWT.open.spijker; if (sp && sp.kies) sp.kies(s.groep, c.vak, c); } else if (s.soort === 'audio' && typeof openFx === 'function') { gekozen = c.pad; openFx(c.pad); } };
            const opn = el('button', 'dawclipopen', '✎'); opn.title = { audio: 'Openen: de effecten van dit geluid', patroon: 'Openen in de Spijker-sequencer', noten: 'Openen: de noten bewerken' }[s.soort];
            opn.addEventListener('pointerdown', (e) => e.stopPropagation()); opn.onclick = (e) => { e.stopPropagation(); openClip(); }; d.appendChild(opn);
            d.addEventListener('dblclick', openClip);
            d.addEventListener('contextmenu', (e) => { e.preventDefault(); clipMenu(e, s, c); });
            d.title = { audio: 'Sleep om te schuiven, rechtsonder om te rekken, Alt+slepen kopieert. Potloodje of dubbelklik: effecten van dit geluid', patroon: 'Klik op het potloodje (of dubbelklik) om dit blokje te openen in de Spijker-sequencer', noten: 'Klik op het potloodje (of dubbelklik) om de noten te openen' }[s.soort];
            return d;
        }
        function tekenClipBeeld(s, c, cv) {
            const r = cv.getBoundingClientRect(); if (!r.width) return; cv.width = r.width; cv.height = r.height; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
            g.fillStyle = 'rgba(255,255,255,.85)';
            if (s.soort === 'noten' && c.noten.length) { const ns = c.noten.map(n => n.noot); const lo = Math.min(...ns) - 1, hi = Math.max(...ns) + 1; c.noten.forEach(n => { if (n.t >= c.lengte) return; const y = cv.height - ((n.noot - lo) / (hi - lo)) * cv.height; g.fillRect(n.t * pxTel, y - 1.5, Math.max(2, n.duur * pxTel - 1), 3); }); }
            if (s.soort === 'patroon') { const gr = groepen[s.groep]; if (!gr) return; const per = stappenPerMaat(gr); const rr = (!c.vak || c.vak === gr.ritmeVak) ? ritmeVan(gr) : (ritmesVan(gr)[c.vak] || { maten: 1, rijen: {} }); const ps = padsVanGroep(s.groep); const tot = per * (rr.maten || 1); ps.forEach((i, pi) => { for (let k = 0; k * 4 / per < c.lengte; k++) { const v = (rr.rijen[i] || [])[k % tot]; if (v) { g.globalAlpha = v === 2 ? 0.45 : 0.9; g.fillRect(k * 4 / per * pxTel + 1, 3 + pi * (cv.height - 6) / Math.max(1, ps.length), Math.max(2, 4 / per * pxTel - 2), Math.max(2, (cv.height - 6) / Math.max(1, ps.length) - 1)); } } }); g.globalAlpha = 1; }
            if (s.soort === 'audio') { const p = pads[c.pad]; if (!p || !p.buffer) return; const dat = p.buffer.getChannelData(0); const h = (c.herhaal || c.lengte) * pxTel; for (let x0 = 0; x0 < cv.width; x0 += h) { for (let x = 0; x < h && x0 + x < cv.width; x++) { const i0 = Math.floor(x / h * dat.length), i1 = Math.floor((x + 1) / h * dat.length); let m = 0; for (let i = i0; i < i1; i += 8) m = Math.max(m, Math.abs(dat[i])); g.fillRect(x0 + x, cv.height / 2 - m * cv.height / 2, 1, Math.max(1, m * cv.height)); } if (x0 > 0) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, 0, 1, cv.height); g.fillStyle = 'rgba(255,255,255,.85)'; } } }
        }
        let menuEl = null;
        function clipMenu(e, s, c) {
            if (menuEl) menuEl.remove();
            menuEl = el('div', 'dawcontext'); menuEl.style.left = e.clientX + 'px'; menuEl.style.top = e.clientY + 'px';
            const item = (t, doe) => { const b = el('button', '', t); b.onclick = () => { menuEl.remove(); menuEl = null; doe(); }; menuEl.appendChild(b); };
            item('Kopie erachter', () => D.kopieerClip(c.id));
            item('Twee keer zo lang (herhalen)', () => D.zetClip(c.id, { lengte: c.lengte * 2 }));
            if (s.soort === 'noten') item('Noten bewerken', () => openNoten(c.id));
            if (s.soort === 'audio') { item('Effecten van dit geluid', () => { gekozen = c.pad; openFx(c.pad); }); item('Terug naar het originele geluid', () => { if (typeof padFlexTerug === 'function') padFlexTerug(c.pad); tekenAlles(); }); }
            if (s.soort === 'patroon') item('Openen in de Spijker-sequencer', () => { SWT.openPlugin('spijker'); const sp = SWT.open.spijker; if (sp && sp.kies) sp.kies(s.groep, c.vak, c); });
            item('Weghalen', () => { D.wisClip(c.id); gekozenClip = null; });
            document.body.appendChild(menuEl);
            setTimeout(() => document.addEventListener('pointerdown', function weg(ev) { if (menuEl && !menuEl.contains(ev.target)) { menuEl.remove(); menuEl = null; } document.removeEventListener('pointerdown', weg); }), 0);
        }

        // ---------------------------------------------------------------- mengpaneel
        // inserts, zoals in Logic: een vak per effect op dit spoor (of op de uitgang als id null is)
        // inserts, zoals in Logic: per strook een rij effecten (daw/inserts.js), elk met een klein knoppenvenster,
        // daarna de Vormers, en onderaan een keuzelijst om een effect toe te voegen. id null = de uitgang.
        let insertPaneel = null;
        function sluitInsertPaneel() { if (insertPaneel) { insertPaneel.remove(); insertPaneel = null; } }
        document.addEventListener('mousedown', (e) => { if (insertPaneel && !insertPaneel.contains(e.target) && !e.target.closest('.dawinsert')) sluitInsertPaneel(); });
        function openInsertPaneel(id, idx, bij) {
            sluitInsertPaneel(); const ins = D.inserts(id)[idx]; if (!ins) return; const def = SWT.INSERTS[ins.id]; if (!def) return;
            const pn = el('div', 'dawinsertpaneel'); insertPaneel = pn;
            const kop = el('div', 'dawinsertpaneelkop'); kop.appendChild(el('b', '', def.naam)); kop.appendChild(el('span', 'swtklein', ' ' + def.uitleg));
            const x = knop('×', 'Sluiten', () => sluitInsertPaneel()); kop.appendChild(x); pn.appendChild(kop);
            const rij = el('div', 'dawinsertknoppen');
            Object.entries(def.params).forEach(([k, pd]) => { if (pd.type === 'patroon') return; const kn = SWT.host.knop({ label: pd.label, min: pd.min, max: pd.max, stap: pd.stap, standaard: pd.standaard }, ins.p[k] === undefined ? pd.standaard : ins.p[k], v => D.zetInsert(id, idx, { p: { [k]: v } })); kn.title = pd.label + (pd.eenheid ? ' in ' + pd.eenheid : ''); rij.appendChild(kn); });
            pn.appendChild(rij);
            if (def.breed) pn.classList.add('breed');
            if (def.paneel) { const eigen = el('div', 'dawinserteigen'); pn.appendChild(eigen); try { def.paneel(eigen, ins, (p) => D.zetInsert(id, idx, { p }), el, () => D.insertKnoop(id, idx)); } catch (e) { console.warn('insert paneel', e); } }
            const voet = el('div', 'dawinsertvoet');
            voet.appendChild(knop(ins.aan === false ? 'Staat uit' : 'Staat aan', 'Aan of uit, zonder hem weg te halen', () => { D.zetInsert(id, idx, { aan: ins.aan === false }); sluitInsertPaneel(); tekenMix(); }, ins.aan === false ? '' : 'aan'));
            voet.appendChild(knop('▲', 'Eerder in de keten', () => { D.schuifInsert(id, idx, idx - 1); sluitInsertPaneel(); }));
            voet.appendChild(knop('▼', 'Later in de keten', () => { D.schuifInsert(id, idx, idx + 1); sluitInsertPaneel(); }));
            voet.appendChild(knop('Weg', 'Dit effect van de strook halen', () => { D.wisInsert(id, idx); sluitInsertPaneel(); }));
            pn.appendChild(voet);
            document.body.appendChild(pn);
            const r = bij.getBoundingClientRect(); const w = def.breed ? 640 : 340; let links = r.right + 8; if (links + w > window.innerWidth - 10) links = Math.max(10, r.left - w - 8); let top = r.top - 10; const h = pn.offsetHeight || 160; if (top + h > window.innerHeight - 10) top = Math.max(10, window.innerHeight - h - 10);
            pn.style.left = links + 'px'; pn.style.top = top + 'px';
        }
        function maakInserts(id) {
            const V = SWT.vormers; const box = el('div', 'dawinserts'); box.appendChild(el('span', 'dawinsertskop', 'Inserts'));
            const lijst = D.inserts ? D.inserts(id) : [];
            lijst.forEach((ins, idx) => {
                const def = SWT.INSERTS && SWT.INSERTS[ins.id]; if (!def) return;
                const slot = el('button', 'dawinsert aan' + (ins.aan === false ? ' uit' : ''), def.naam); slot.title = def.uitleg + '. Klik voor de knoppen' + (ins.aan === false ? ' (staat uit)' : '');
                slot.onclick = (e) => { e.stopPropagation(); openInsertPaneel(id, idx, slot); };
                box.appendChild(slot);
            });
            const vAan = V ? (id === null ? (V.opAlles() && V.actief()) : (V.opSpoor(id) && V.actief())) : false;
            if (vAan) {
                const slot = el('button', 'dawinsert aan vormers', 'Vormers' + (V.aantalAan() ? ' (' + V.aantalAan() + ')' : ''));
                slot.title = (id === null ? 'De Vormers staan op de uitgang: alles wat klinkt gaat erdoorheen.' : 'De Vormers staan op dit spoor.') + ' Klik om het venster te openen; rechtsklik om ze eraf te halen';
                slot.onclick = (e) => { e.stopPropagation(); V.open(); };
                slot.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); if (id === null) V.zetAlles(false); else V.zetSpoor(id, false); };
                box.appendChild(slot);
            }
            const se = el('select', 'dawinsertkeuze'); se.title = 'Een effect op deze strook zetten; het komt achteraan in de keten';
            se.add(new Option('+ Effect', ''));
            (SWT.insertLijst ? SWT.insertLijst() : []).forEach(x => se.add(new Option(x.naam, x.id)));
            if (V && !vAan) se.add(new Option('Vormers (curven in de maat)', 'vormers'));
            se.onchange = () => { const v = se.value; se.value = ''; if (!v) return; if (v === 'vormers') { if (id === null) V.zetAlles(true); else V.zetSpoor(id, true); return; } const idx = D.voegInsert(id, v); setTimeout(() => { const slot = document.querySelector('.dawmixrij .dawstrip' + (id === null ? '.dawmaster' : '[data-id="' + id + '"]') + ' .dawinsert:nth-of-type(' + (idx + 1) + ')'); if (slot) openInsertPaneel(id, idx, slot); }, 60); };
            se.onmousedown = (e) => e.stopPropagation(); se.onclick = (e) => e.stopPropagation();
            box.appendChild(se);
            return box;
        }
        function maakStrip(s) {
                const strip = el('div', 'dawstrip'); strip.style.setProperty('--sk', s.kleur); strip.dataset.id = s.id;
                strip.appendChild(el('b', 'dawstripnaam', s.naam));
                strip.appendChild(el('em', 'dawstripsoort', { audio: 'geluid', patroon: 'patroon', noten: 'melodie' }[s.soort] || ''));
                strip.appendChild(maakInserts(s.id));
                const fx = el('div', 'dawstripfx');
                [['galm', 'Galm', 0, 1, 'Ruimte: hoeveel van dit spoor naar de galm gaat'], ['echo', 'Echo', 0, 1, 'Echo op een gepunteerde achtste'], ['filter', 'Toon', 0, 1, 'Het filter: dicht is dof, open is helder'], ['vervorm', 'Ruw', 0, 1, 'Vervorming']].forEach(([k, l, a, b, t]) => { const kn = SWT.host.knop({ label: l, min: a, max: b, stap: 0.01, standaard: k === 'filter' ? 1 : 0 }, s.fx[k] === undefined ? (k === 'filter' ? 1 : 0) : s.fx[k], v => D.zetSpoor(s.id, { fx: { [k]: v } })); kn.classList.add('klein'); kn.title = t; fx.appendChild(kn); });
                strip.appendChild(fx);
                const pan = SWT.host.knop({ label: 'Pan', min: -1, max: 1, stap: 0.01, standaard: 0 }, s.pan || 0, v => D.zetSpoor(s.id, { pan: v })); pan.classList.add('klein'); pan.title = 'Links of rechts'; strip.appendChild(pan);
                const fb = el('div', 'dawfader'); const meter = el('canvas', 'dawmeter'); meter.width = 8; meter.height = 110; const sch = el('input'); sch.type = 'range'; sch.min = 0; sch.max = 1.2; sch.step = 0.01; sch.value = s.volume; sch.title = 'Volume van dit spoor'; sch.oninput = () => D.zetSpoor(s.id, { volume: +sch.value });
                fb.appendChild(meter); fb.appendChild(sch); strip.appendChild(fb);
                const ms = el('div', 'dawstripms'); ms.appendChild(knop('M', 'Stil', () => { D.zetSpoor(s.id, { mute: !s.mute }); tekenSporen(); tekenMix(); }, s.mute ? 'aan' : '')); ms.appendChild(knop('S', 'Solo', () => { D.zetSpoor(s.id, { solo: !s.solo }); D.project.sporen.forEach(x => D._zetBus(x)); tekenSporen(); tekenMix(); }, s.solo ? 'aan solo' : '')); strip.appendChild(ms);
                strip.onclick = () => { if (gekozenSpoor !== s.id) { gekozenSpoor = s.id; sporenEl.querySelectorAll('.dawspoor').forEach(x => x.classList.toggle('gekozen', x.dataset.id === s.id)); mixRij.querySelectorAll('.dawstrip').forEach(x => x.classList.toggle('gekozen', x.dataset.id === s.id)); tekenKanaal(); } };
                if (gekozenSpoor === s.id) strip.classList.add('gekozen');
                return strip;
        }
        function maakMaster() {
            const ms = el('div', 'dawstrip dawmaster'); ms.appendChild(el('b', 'dawstripnaam', 'Uitgang')); ms.appendChild(el('em', 'dawstripsoort', 'alles samen'));
            ms.appendChild(maakInserts(null));
            const mm = el('canvas', 'dawmeter groot'); mm.width = 14; mm.height = 150; ms.appendChild(mm); ms.appendChild(el('p', 'dawmasteruitleg', 'Alles samen, dan de compressor van de studio.')); return ms;
        }
        function tekenMix() {
            mixRij.innerHTML = '';
            D.project.sporen.forEach(s => mixRij.appendChild(maakStrip(s)));
            mixRij.appendChild(maakMaster());
            tekenKanaal();
        }
        // de kanaalstrook in de inspecteur (rechts), zoals in Logic: het gekozen spoor, anders de uitgang
        function tekenKanaal() {
            const rechts = document.querySelector('.swgekozen'); if (!rechts) return;
            let vak = rechts.querySelector('.swkanaal'); if (!vak) { vak = el('div', 'swkanaal'); rechts.insertBefore(vak, rechts.firstChild); }
            vak.innerHTML = '';
            const s = D.spoor(gekozenSpoor);
            vak.appendChild(el('b', 'swkop', 'Kanaalstroken'));
            if (s) vak.appendChild(maakStrip(s));
            vak.appendChild(maakMaster());
            vak.querySelectorAll('canvas.dawmeter').forEach(m => m.remove());
            if (!s) vak.appendChild(el('p', 'swtklein swkanaaluitleg', 'Klik een spoor aan: zijn kanaalstrook komt hier naast de uitgang, met inserts, zenden, pan en volume.'));
        }
        function tekenMeters() {
            mixRij.querySelectorAll('.dawstrip').forEach(st => { const cv = st.querySelector('canvas.dawmeter'); if (!cv) return; const v = Math.min(1, D.niveau(st.dataset.id || null) * 1.1); const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); const h = v * cv.height; const gr = g.createLinearGradient(0, cv.height, 0, 0); gr.addColorStop(0, '#3aa66b'); gr.addColorStop(0.75, '#e8b923'); gr.addColorStop(1, '#c8412d'); g.fillStyle = '#1d1a15'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = gr; g.fillRect(0, cv.height - h, cv.width, h); });
        }

        // ---------------------------------------------------------------- transport bijwerken
        function toonTransport() {
            kSpeel.textContent = D.speelt ? '❚❚' : '▶'; kSpeel.classList.toggle('aan', D.speelt);
            kOp.classList.toggle('aan', !!D.neemtOp); kLus.classList.toggle('aan', D.project.lus.aan); kMet.classList.toggle('aan', !!D.project.metronoom); kRek.classList.toggle('aan', !!D.project.rekken);
            selGrond.value = D.project.toonsoort.grond; selLadder.value = D.project.toonsoort.ladder; selRaster.value = String(D.project.raster || 1);
            if (document.activeElement !== tempoIn) tempoIn.value = Math.round(60 / slagDuur());
            if (document.activeElement !== naamVeld) naamVeld.textContent = D.project.naam;
        }
        let laatsteTheorie = 0;
        function zegTheorie(tekst) {
            const sp = theorie.querySelector('span'); const ts = D.project.toonsoort;
            sp.textContent = tekst || ('Je nummer staat in ' + T.NAMEN[ts.grond] + ' ' + ts.ladder + '. ' + (T.LADDERS[ts.ladder] ? T.LADDERS[ts.ladder].uitleg : ''));
            laatsteTheorie = performance.now();
        }
        // wat klinkt er nu? de noten van alle melodiesporen rond de afspeelkop
        function theorieNu(pos) {
            if (performance.now() - laatsteTheorie < 4000) return;
            const nu = []; D.project.sporen.forEach(s => { if (s.soort !== 'noten' || !D.hoorbaar(s)) return; s.clips.forEach(c => c.noten.forEach(n => { const a = c.start + n.t; if (pos >= a && pos < a + n.duur && n.t < c.lengte) nu.push(n.noot); })); });
            const ts = D.project.toonsoort; const t = nu.length ? T.uitleg([...new Set(nu)].sort((a, b) => a - b), ts.grond, ts.ladder) : '';
            const sp = theorie.querySelector('span'); if (t && sp.textContent !== t) sp.textContent = t;
        }
        function tekenAlles() { tekenLiniaal(); tekenSporen(); tekenMix(); toonTransport(); }
        SWT.dawHerteken = () => tekenSporen();

        // de afspeelkop en de teller, elke frame
        function frame() {
            const pos = D.positie(); const maat = Math.floor(pos / 4) + 1, tel = Math.floor(pos % 4) + 1;
            teller.querySelector('.maat').textContent = maat; teller.querySelector('.tel').textContent = tel;
            const x = 170 + pos * pxTel - tl.scrollLeft;
            kop.style.transform = 'translateX(' + x + 'px)';
            if (D.speelt) { theorieNu(pos); const zicht = tl.clientWidth - 170; if (pos * pxTel > tl.scrollLeft + zicht - 60 || pos * pxTel < tl.scrollLeft) tl.scrollLeft = Math.max(0, pos * pxTel - 40); }
            tekenMeters();
            requestAnimationFrame(frame);
        }
        tl.addEventListener('scroll', () => { lin.style.transform = ''; });

        // ---------------------------------------------------------------- toetsen
        document.addEventListener('keydown', (e) => {
            if (!dawFocus || ['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement || {}).tagName) || (document.activeElement && document.activeElement.isContentEditable)) return;
            if (document.querySelector('.synthmodal:not([style*="none"])')) return;
            if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); D.speelt ? D.stop() : D.speel(); }
            else if ((e.key === 'Delete' || e.key === 'Backspace') && gekozenClip) { e.preventDefault(); D.wisClip(gekozenClip); gekozenClip = null; }
            else if (e.key.toLowerCase() === 'd' && (e.ctrlKey || e.metaKey) && gekozenClip) { e.preventDefault(); const c = D.kopieerClip(gekozenClip); if (c) gekozenClip = c.id; }
            else if (e.key === 'Home') { D.naarBegin(); }
        }, true);

        setTimeout(() => { if (SWT.vormers) SWT.vormers.herstel(); tekenKanaal(); }, 900);
        D.luister((wat) => {
            if (wat === 'sporen' || wat === 'project' || wat === 'clips') { tekenAlles(); vulBieb(); }
            else if (wat === 'mixer') tekenMix();
            else if (wat === 'transport' || wat === 'opname' || wat === 'positie' || wat === 'einde') toonTransport();
        });
        // de bibliotheek bijwerken als er pads of groepen veranderen
        let biebStempel = '';
        setInterval(() => { const st = pads.map(p => (p.buffer ? p.buffer.length : 0) + (p.naam || '')).join('|') + groepen.map(g => g.naam + JSON.stringify(g.ritmes || {}).length + (g.ritme ? JSON.stringify(g.ritme).length : 0)).join('|'); if (st !== biebStempel) { biebStempel = st; vulBieb(); } }, 1500);

        tekenAlles(); vulBieb(); zegTheorie(); requestAnimationFrame(frame);
        SWT.dawPaneel = { tekenAlles, openNoten, zegTheorie, tekenKanaal, pxTel: () => pxTel, kies: (cid) => { gekozenClip = cid; }, kiesSpoor: (sid) => { gekozenSpoor = sid; tekenSporen(); tekenMix(); } };
    }

    // ==================================================================== de notenbewerker
    // Een pianorol met de toonladder erin getekend, de akkoorden per tel erboven,
    // en uitleg bij elke noot die je zet.
    function openNoten(cid) {
        const v = D.clipVan(cid); if (!v) return;
        if (SWT._notenSluit) { try { SWT._notenSluit(); } catch (e) {} SWT._notenSluit = null; }   // één notenrol tegelijk: anders klik je in een oud venster
        const { spoor: s, clip: c } = v; const ts = D.project.toonsoort;
        const k = SWT.host.kast({ id: 'noten', model: 'Noten', naar: s.naam + ' · ' + (c.naam || 'melodie') + ' · ' + T.NAMEN[ts.grond] + ' ' + ts.ladder, breedte: 1240 });
        const st = { laag: 36, hoog: 96, stap: 0.25, alleenLadder: true, lengte: 1, vorige: null };
        const balk = el('div', 'notenbalk'); k.plaat.appendChild(balk);
        const bk = (t, titel, doe, kl) => { const b = knop(t, titel, doe, kl); balk.appendChild(b); return b; };
        const lad = bk('Alleen de toonladder', 'Je kunt alleen noten zetten die in de toonladder van je nummer zitten. Zo klinkt alles samen. Zet uit om ook kleurtonen te gebruiken', () => { st.alleenLadder = !st.alleenLadder; lad.classList.toggle('aan', st.alleenLadder); }, 'aan');
        const lenSel = el('select'); [['0.25', '1/16'], ['0.5', '1/8'], ['1', '1/4'], ['2', '1/2'], ['4', 'hele']].forEach(([a, b]) => lenSel.add(new Option('Noot ' + b, a))); lenSel.value = '1'; lenSel.title = 'Hoe lang een nieuwe noot is'; lenSel.onchange = () => { st.lengte = +lenSel.value; }; balk.appendChild(lenSel);
        const rasSel = el('select'); [['0.25', 'raster 1/16'], ['0.5', 'raster 1/8'], ['1', 'raster 1/4']].forEach(([a, b]) => rasSel.add(new Option(b, a))); rasSel.value = '0.25'; rasSel.onchange = () => { st.stap = +rasSel.value; teken(); }; balk.appendChild(rasSel);
        bk('Op de maat', 'Kwantiseren: alle noten naar het raster', () => { c.noten.forEach(n => { n.t = Math.round(n.t / st.stap) * st.stap; n.duur = Math.max(st.stap, Math.round(n.duur / st.stap) * st.stap); }); klaar(); });
        bk('Hoger', 'Alles een stap hoger in de toonladder', () => { c.noten.forEach(n => { n.noot = T.naarLadder(n.noot + 1, ts.grond, ts.ladder) === n.noot ? n.noot + 2 : T.naarLadder(n.noot + 1, ts.grond, ts.ladder); }); klaar(); });
        bk('Lager', 'Alles een stap lager in de toonladder', () => { c.noten.forEach(n => { const l = T.naarLadder(n.noot - 1, ts.grond, ts.ladder); n.noot = l === n.noot ? n.noot - 2 : l; }); klaar(); });
        const impStijl = el('select'); impStijl.title = 'In welke stijl de improvisator speelt'; (SWT.improStijlen || [['zingend', 'zingend']]).forEach(([v, t]) => impStijl.add(new Option('stijl: ' + t, v))); balk.appendChild(impStijl);
        bk('Improviseer', 'De improvisator vult deze clip met een melodie in jouw toonsoort en stijl: een thema, een variatie, een tegenthema en een slot op de grondtoon. Elke keer anders', () => { const im = SWT.maakImprovisator({ speel() {}, ladder: () => T.LADDERS[ts.ladder].iv, grond: () => ts.grond, bereik: () => [55, 81], akkoord: (m) => { const klinkt = []; D.project.sporen.forEach(x => { if (x.soort !== 'noten' || x.id === s.id) return; x.clips.forEach(cc => cc.noten.forEach(nn => { const a = cc.start + nn.t - c.start; if (a < (m + 1) * 4 && a + nn.duur > m * 4) klinkt.push(nn.noot); })); }); return klinkt.length >= 2 ? klinkt.sort((x, y) => x - y) : null; } }); im.zet({ deel: 0.25, dichtheid: 0.55, stijl: impStijl.value, lengte: 0.95 }); const r = im.proef(Math.ceil(c.lengte / 4)); const T0 = slagDuur(); c.noten = r.map(x => ({ t: Math.round(x.t / T0 / 0.25) * 0.25, noot: x.noot, duur: Math.max(0.25, Math.round(x.duur / T0 / 0.25) * 0.25), kracht: x.kracht })).filter(n => n.t < c.lengte); klaar(); uitleg.textContent = 'Stijl ' + impStijl.value + ': een thema van twee maten, een variatie daarop, een tegenthema dat hoger en voller is, en een slot dat op ' + T.NAMEN[ts.grond] + ' eindigt, de grondtoon. Staan er akkoorden op een ander spoor, dan zoekt hij die tonen op de zware tellen.'; });
        bk('Leeg', 'Alle noten weg', () => { if (confirm('Alle noten uit deze clip weghalen?')) { c.noten = []; klaar(); } });
        bk('▶ Luister', 'Speel alleen deze clip. Onder de rol zie je of er geluid uit de studio komt', async () => { const cx = SWT.host.ctx(); if (cx.state !== 'running') { try { await cx.resume(); } catch (e) {} } if (!c.noten.length) { uitleg.textContent = 'Deze clip heeft nog geen noten. Klik in de rol of druk op Improviseer.'; return; } if (s.mute) { uitleg.textContent = 'Dit spoor staat op stil (de knop M bij het spoor is aan). Zet M uit om het te horen.'; } const nu = SWT.host.ctx().currentTime + 0.05; c.noten.forEach(n => { const t = nu + n.t * slagDuur(); if (s.instrument === 'pad') { if (s.pad !== undefined) speel(s.pad, t, { halveTonen: n.noot - 60, duur: n.duur * slagDuur(), volume: n.kracht }); } else { const inst = D.instrument(s); if (inst && inst.speelOp) inst.speelOp(n.noot, n.kracht || 0.8, t, n.duur * slagDuur()); } }); SWT.luisterCheck && SWT.luisterCheck(uitleg, c.noten.reduce((a, n) => Math.max(a, n.t + n.duur), 0) * slagDuur(), s); });
        // akkoorden van de toonsoort om in te voegen
        const akBalk = el('div', 'notenakkoorden'); akBalk.innerHTML = '<b title="De zeven akkoorden die bij je toonsoort horen. Klik er een en klik dan in de rol waar hij moet komen">Akkoorden in ' + T.NAMEN[ts.grond] + ' ' + ts.ladder + '</b>'; k.plaat.appendChild(akBalk);
        let akKeuze = null;
        T.akkoordenIn(ts.grond, ts.ladder).forEach((a, i) => { const b = knop(a.roman + '  ' + a.naam, a.uitleg ? 'Trap ' + a.roman + ': ' + a.uitleg : '', () => { akKeuze = akKeuze === i ? null : i; akBalk.querySelectorAll('button').forEach((x, j) => x.classList.toggle('aan', j === akKeuze)); uitleg.textContent = akKeuze === null ? '' : 'Klik in de rol om ' + a.naam + ' te zetten. ' + (a.uitleg ? 'Trap ' + a.roman + ' is ' + a.uitleg + '.' : ''); }); akBalk.appendChild(b); });
        const akRij = el('div', 'notenakkoordrij'); akRij.title = 'Welk akkoord er op elke tel klinkt, met de trap in je toonsoort'; k.plaat.appendChild(akRij);
        const uitleg = el('p', 'notenuitleg', (c.noten.length ? '' : 'Deze clip is nog leeg. ') + 'Klik in de rol om een noot te zetten (je hoort hem meteen), sleep om hem te verplaatsen of aan de rechterkant langer te maken, rechtermuisknop haalt hem weg. Een akkoordknop en dan een klik zet een heel akkoord; Improviseer verzint een melodie; Luister speelt de clip. De lichte rijen zijn de toonladder van je nummer.'); k.plaat.appendChild(uitleg);
        const rol = el('div', 'notenrol'); k.plaat.appendChild(rol);
        const cv = el('canvas'); rol.appendChild(cv);
        const RIJ = 12, KLAV = 46;
        const W = () => KLAV + c.lengte * 4 / st.stap * (st.stap * 4 >= 1 ? 30 : 30) / 4 * st.stap * 4;
        const tW = () => Math.max(22, Math.min(80, (rol.clientWidth - KLAV - 4) / c.lengte));   // pixels per tel
        function teken() {
            const tw = tW(); const n = st.hoog - st.laag + 1;
            cv.width = KLAV + Math.ceil(c.lengte * tw); cv.height = n * RIJ + 22; const g = cv.getContext('2d');
            g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, cv.width, cv.height);
            // akkoordnamen per tel bovenaan
            akRij.innerHTML = ''; let vorigeAk = '';
            for (let t = 0; t < c.lengte; t++) { const klinkt = c.noten.filter(x => x.t < t + 1 && x.t + x.duur > t).map(x => x.noot); const a = klinkt.length >= 2 ? T.akkoord(klinkt) : null; if (a) { const tr = T.trap(a.grond, /m(?!aj)|dim/.test(a.naam.slice(1)), ts.grond, ts.ladder); const tekst = a.naam + (tr ? ' ' + tr.roman : ''); if (tekst !== vorigeAk) { const sp = el('span', '', tekst); sp.style.left = (46 + t * tw + 3 - rol.scrollLeft) + 'px'; sp.title = a.uitleg + (tr ? '. Trap ' + tr.roman + ': ' + tr.uitleg : ''); akRij.appendChild(sp); } vorigeAk = tekst; } else vorigeAk = ''; }
            for (let r = 0; r < n; r++) {
                const noot = st.hoog - r; const y = 22 + r * RIJ; const zwart = T.NAMEN[noot % 12].includes('#'); const inL = T.inLadder(noot, ts.grond, ts.ladder);
                g.fillStyle = inL ? (noot % 12 === ts.grond ? '#f1dfa3' : '#fffdf6') : '#e9e2d0'; g.fillRect(KLAV, y, cv.width - KLAV, RIJ);
                g.fillStyle = zwart ? '#2a2723' : '#fffef9'; g.fillRect(0, y, KLAV - 2, RIJ - 1);
                if (noot % 12 === 0 || noot % 12 === ts.grond) { g.fillStyle = zwart ? '#fff' : '#3b2a1e'; g.font = '9px "Segoe UI", Helvetica, Arial'; g.fillText(T.nootNaam(noot), 3, y + RIJ - 3); }
                g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(KLAV, y + RIJ - 1, cv.width - KLAV, 1);
            }
            for (let t = 0; t <= c.lengte / st.stap; t++) { const x = KLAV + t * st.stap * tw; const tel = t * st.stap; g.fillStyle = tel % 4 === 0 ? 'rgba(59,42,30,.55)' : tel % 1 === 0 ? 'rgba(59,42,30,.22)' : 'rgba(59,42,30,.07)'; g.fillRect(Math.round(x), 22, 1, cv.height - 22); }
            c.noten.forEach(x => { if (x.noot < st.laag || x.noot > st.hoog) return; const y = 22 + (st.hoog - x.noot) * RIJ; const inL = T.inLadder(x.noot, ts.grond, ts.ladder); g.fillStyle = s.kleur; g.globalAlpha = 0.45 + 0.55 * (x.kracht || 0.8); g.fillRect(KLAV + x.t * tw + 1, y + 1, Math.max(3, x.duur * tw - 2), RIJ - 2); g.globalAlpha = 1; g.strokeStyle = inL ? 'rgba(0,0,0,.45)' : '#c8412d'; g.lineWidth = inL ? 1 : 2; g.strokeRect(KLAV + x.t * tw + 1.5, y + 1.5, Math.max(3, x.duur * tw - 3), RIJ - 3); });
        }
        const plek = (e) => { const r = cv.getBoundingClientRect(); const tw = tW(); const x = e.clientX - r.left - KLAV, y = e.clientY - r.top - 22; return { t: x / tw, noot: st.hoog - Math.floor(y / RIJ) }; };
        const nootOp = (p) => c.noten.find(x => x.noot === p.noot && p.t >= x.t && p.t < x.t + x.duur);
        const hoor = (noot, duur) => { const t = SWT.host.ctx().currentTime + 0.01; if (s.instrument === 'pad') { if (s.pad !== undefined) speel(s.pad, t, { halveTonen: noot - 60, duur: duur || 0.3 }); } else { const inst = D.instrument(s); if (inst && inst.speelOp) inst.speelOp(noot, 0.8, t, duur || 0.3); } };
        let sleep = null;
        cv.addEventListener('contextmenu', (e) => { e.preventDefault(); const n = nootOp(plek(e)); if (n) { c.noten = c.noten.filter(x => x !== n); klaar(); } });
        cv.addEventListener('pointerdown', (e) => {
            if (e.button === 2) return; const p = plek(e); if (p.t < 0 || p.t >= c.lengte) return;
            const bestaand = nootOp(p);
            if (bestaand) { const tw = tW(); const rechts = (bestaand.t + bestaand.duur - p.t) * tw < 8; sleep = { n: bestaand, rek: rechts, dt: p.t - bestaand.t, dn: 0 }; cv.setPointerCapture(e.pointerId); return; }
            const t = Math.floor(p.t / st.stap) * st.stap;
            if (akKeuze !== null) { const a = T.akkoordenIn(ts.grond, ts.ladder)[akKeuze]; a.noten.forEach(nn => c.noten.push({ t, noot: nn + 12, duur: Math.max(st.lengte, 1), kracht: 0.7 })); a.noten.forEach(nn => hoor(nn + 12, 0.6)); uitleg.textContent = a.naam + ' (trap ' + a.roman + ') gezet: ' + a.noten.map(x => T.nootNaam(x + 12)).join(', ') + '. ' + (a.uitleg ? 'Dit akkoord is ' + a.uitleg + '.' : ''); klaar(); return; }
            let noot = p.noot; if (st.alleenLadder) noot = T.naarLadder(noot, ts.grond, ts.ladder);
            const nieuw = { t, noot, duur: st.lengte, kracht: 0.8 }; c.noten.push(nieuw); hoor(noot, Math.min(0.6, st.lengte * slagDuur()));
            // uitleg: welke noot, en de afstand tot de vorige
            const vor = st.vorige; let tekst = T.uitleg([noot], ts.grond, ts.ladder) + '.';
            if (vor !== null && vor !== noot) { const iv = T.interval(vor, noot); tekst += ' Van ' + T.nootNaam(vor) + ' naar ' + T.nootNaam(noot) + ' is een ' + iv.naam + ': ' + iv.gevoel + '.'; }
            const tegelijk = c.noten.filter(x => x !== nieuw && x.t <= t && x.t + x.duur > t).map(x => x.noot).concat([noot]); if (tegelijk.length >= 3) tekst += ' ' + T.uitleg(tegelijk.sort((a, b) => a - b), ts.grond, ts.ladder) + '.';
            uitleg.textContent = tekst; st.vorige = noot;
            sleep = { n: nieuw, rek: true, dt: 0, nieuw: true }; cv.setPointerCapture(e.pointerId); teken();
        });
        cv.addEventListener('pointermove', (e) => {
            if (!sleep) return; const p = plek(e);
            if (sleep.rek) sleep.n.duur = Math.max(st.stap, Math.round((p.t - sleep.n.t) / st.stap) * st.stap || st.stap);
            else { sleep.n.t = Math.max(0, Math.min(c.lengte - st.stap, Math.round((p.t - sleep.dt) / st.stap) * st.stap)); let nn = p.noot; if (st.alleenLadder) nn = T.naarLadder(nn, ts.grond, ts.ladder); if (nn !== sleep.n.noot) { sleep.n.noot = nn; hoor(nn, 0.2); } }
            teken();
        });
        cv.addEventListener('pointerup', () => { if (sleep) { sleep = null; klaar(); } });
        function klaar() { D.bewaar(); D.meld('clips'); teken(); }
        rol.addEventListener('scroll', () => teken());
        SWT._notenSluit = SWT.host.sluitBij('noten', k, () => { SWT._notenSluit = null; window.removeEventListener('resize', teken); });
        setTimeout(() => { teken(); rol.scrollTop = (st.hoog - 76) * RIJ; }, 20); setTimeout(() => { rol.scrollTop = (st.hoog - 76) * RIJ; }, 300);
        window.addEventListener('resize', teken);
    }

    // starten zodra de studio er staat
    (function wacht(n) { if (document.querySelector('.werkvlak') && typeof pads !== 'undefined') bouw(); else if (n < 200) setTimeout(() => wacht(n + 1), 50); })(0);
})();
