'use strict';
/* Live Performer (Anne, 11-11-2026: "iets om muziek te laten ontstaan, zoals met de effecten en theremin, iets van een
   looper, en dat je later arrangementen kunt maken; met toeval, maar wel dat het klinkt").
   Een looper op de klok van de studio: een lus van 1 tot 8 maten. Je neemt lagen op van alles wat klinkt (theremin,
   Orkest, gitaar, microKORG, effecten) of van de microfoon; elke laag loopt mee, met volume, pan en eigen effecten.
   Toeval: drie stemmen (drone, melodie, pols) die zelf spelen, altijd in de toonsoort van je nummer, met knoppen voor
   kans en dichtheid; bevalt het, dan vang je ze in een laag. Naar arrangement: elke laag wordt een pad en een spoor. */
(function () {
    const T = () => SWT.theorie;
    const ts = () => (SWT.daw && SWT.daw.project && SWT.daw.project.toonsoort) || { grond: 9, ladder: 'mineur' };
    const kiesLadder = (l) => (T() && T().LADDERS && T().LADDERS[l]) ? l : 'mineur';
    // toeval met een zaad, zodat "Nieuw" steeds iets anders geeft maar een stem zichzelf herhaalt
    const maakToeval = (zaad) => { let s = (zaad * 9301 + 49297) % 233280 || 1; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };

    SWT.registreer({
        id: 'liveperformer', naam: 'Live Performer', knop: 'Live Performer', groep: 'Instrumenten',
        uitleg: 'Looper om muziek te laten ontstaan: lagen opnemen van alles wat klinkt (theremin, instrumenten, effecten) of de microfoon, toeval-stemmen in je toonsoort, en alles naar sporen voor je arrangement',
        open(host) {
            const c = host.ctx();
            const st = { maten: 2, bron: 'alles', volume: 0.9, via: null, zaad: 3,
                         stemmen: { drone: { aan: false, instrument: 'strijkers', kans: 0.7, dicht: 0.2, volume: 0.5 }, melodie: { aan: false, instrument: 'piano', kans: 0.6, dicht: 0.5, volume: 0.7 }, pols: { aan: false, instrument: 'marimba', kans: 0.8, dicht: 0.6, volume: 0.6 } } };
            try { Object.assign(st, JSON.parse(localStorage.getItem('swt-liveperformer') || '{}')); } catch (e) {}
            const bewaar = () => { try { localStorage.setItem('swt-liveperformer', JSON.stringify(st)); } catch (e) {} };
            const k = host.kast({ id: 'liveperformer', model: 'Live Performer', naar: 'laat muziek ontstaan, laag over laag, en zet het later in je arrangement', breedte: 1100 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster lprooster'; k.plaat.appendChild(rooster);
            const el = (tag, klas, html) => { const e = document.createElement(tag); if (klas) e.className = klas; if (html !== undefined) e.innerHTML = html; return e; };

            // ---------------------------------------------------------------- geluid: lagen naar de uitgang
            // De lagen gaan rechtstreeks naar de compressor van de studio, niet door de uitgang: zo hoor je ze wel,
            // maar neemt de tap "alles wat klinkt" ze niet nog eens op (geen stapeling van wat er al loopt).
            const uit = c.createGain(); uit.gain.value = st.volume;
            const naarUitgang = () => { try { uit.disconnect(); } catch (e) {} if (st.via && SWT.daw && SWT.daw.spoor(st.via)) uit.connect(SWT.daw.bus(SWT.daw.spoor(st.via)).inn); else if (typeof compressor !== 'undefined' && compressor) uit.connect(compressor); else uit.connect(host.uitgang()); };
            naarUitgang();

            // ---------------------------------------------------------------- de klok
            const slag = () => host.slagDuur();
            const lusDuur = () => st.maten * 4 * slag();
            let eigenNul = 0;
            const nul = () => (typeof klokNul !== 'undefined' && klokNul) ? klokNul : (eigenNul || (eigenNul = c.currentTime + 0.05));
            const volgendeStart = (marge) => { const D = lusDuur(); const n0 = nul(); const nu = c.currentTime + (marge || 0.05); return n0 + Math.ceil((nu - n0) / D) * D; };
            const plekInLus = () => { const D = lusDuur(); return (((c.currentTime - nul()) / D) % 1 + 1) % 1; };

            // ---------------------------------------------------------------- lagen
            const lagen = [];   // { naam, buffer, bron(node), gain, pan, keten[], inserts[], stil, kleur }
            let lopen = true;
            function speelLaag(l, start) {
                stopLaag(l);
                const s = c.createBufferSource(); s.buffer = l.buffer; s.loop = true; s.loopStart = 0; s.loopEnd = Math.min(l.buffer.duration, lusDuur());
                const D = lusDuur(); const t = start === undefined ? c.currentTime + 0.02 : start; const n0 = nul();
                const offset = (((t - n0) / D) % 1 + 1) % 1 * D;
                s.connect(l.gain); try { s.start(t, Math.min(offset, Math.max(0, l.buffer.duration - 0.01))); } catch (e) { console.warn('laag', e); }
                l.bron = s;
            }
            function stopLaag(l) { if (l.bron) { try { l.bron.stop(); } catch (e) {} try { l.bron.disconnect(); } catch (e) {} l.bron = null; } }
            function bouwKeten(l) {
                (l.keten || []).forEach(x => { try { x.uit.disconnect(); x.weg && x.weg(); } catch (e) {} }); try { l.pan.disconnect(); } catch (e) {}
                let vorige = l.pan; l.keten = [];
                (l.inserts || []).forEach((ins, idx) => { const def = SWT.INSERTS && SWT.INSERTS[ins.id]; if (!def) return; let n; try { n = def.maak(c); } catch (e) { return; } Object.entries(def.params).forEach(([key, pd]) => { if (pd.type) return; n.zet(key, ins.p[key] === undefined ? pd.standaard : ins.p[key]); }); vorige.connect(n.inn); vorige = n.uit; n.idx = idx; l.keten.push(n); });
                vorige.connect(uit);
            }
            function nieuweLaag(buffer, naam) {
                const l = { naam, buffer, gain: c.createGain(), pan: c.createStereoPanner(), inserts: [], keten: [], stil: false, volume: 0.9, kleur: ['#c8412d', '#d9a531', '#3aa66b', '#3b6fb6', '#8a4fb6', '#d97d31'][lagen.length % 6] };
                l.gain.gain.value = l.volume; l.gain.connect(l.pan); bouwKeten(l); lagen.push(l);
                if (lopen) speelLaag(l); tekenLagen(); return l;
            }
            function wisLaag(l) { stopLaag(l); (l.keten || []).forEach(x => { try { x.uit.disconnect(); x.weg && x.weg(); } catch (e) {} }); const i = lagen.indexOf(l); if (i >= 0) lagen.splice(i, 1); tekenLagen(); }
            function allesOpnieuw() { const t = c.currentTime + 0.05; lagen.forEach(l => { if (lopen && !l.stil) speelLaag(l, t); else stopLaag(l); }); }

            // ---------------------------------------------------------------- opnemen: een tap op alles wat klinkt, of de microfoon
            const rec = { proc: null, stil: null, chunks: [], bezig: null, bronNode: null, mic: null };
            function zetTap() {
                if (rec.proc) return;
                const proc = c.createScriptProcessor(4096, 2, 2); const stilG = c.createGain(); stilG.gain.value = 0; proc.connect(stilG); stilG.connect(c.destination);
                proc.onaudioprocess = (e) => {
                    const t0 = e.playbackTime; const L = e.inputBuffer.getChannelData(0), R = e.inputBuffer.getChannelData(1);
                    if (!rec.bezig) return;
                    const b = rec.bezig; const sr = c.sampleRate; const t1 = t0 + L.length / sr;
                    if (t1 <= b.start) return;                                   // nog voor het begin
                    if (t0 >= b.einde) { rondAf(); return; }
                    const van = Math.max(0, Math.round((b.start - t0) * sr)), tot = Math.min(L.length, Math.round((b.einde - t0) * sr));
                    const plek = Math.round((Math.max(t0, b.start) - b.start) * sr);
                    for (let i = van; i < tot; i++) { const j = plek + i - van; if (j < b.L.length) { b.L[j] += L[i]; b.R[j] += R[i]; } }
                    if (t1 >= b.einde) rondAf();
                };
                rec.proc = proc; rec.stil = stilG; zetBron();
            }
            function zetBron() {
                if (!rec.proc) return; if (rec.bronNode) { try { rec.bronNode.disconnect(rec.proc); } catch (e) {} rec.bronNode = null; }
                if (st.bron === 'mic') { if (rec.mic) { rec.mic.connect(rec.proc); rec.bronNode = rec.mic; } }
                else { const u = host.uitgang(); u.connect(rec.proc); rec.bronNode = u; }
            }
            async function micAan() {
                if (rec.mic) return true;
                try { const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); rec.mic = c.createMediaStreamSource(stream); rec.micStream = stream; zetBron(); return true; }
                catch (e) { melding('De microfoon kon niet open: ' + e.message); return false; }
            }
            function startOpname() {
                if (rec.bezig) return; zetTap();
                const D = lusDuur(); const start = lagen.length || (typeof klokNul !== 'undefined' && klokNul) ? volgendeStart(0.1) : c.currentTime + 0.1;
                if (!lagen.length && !(typeof klokNul !== 'undefined' && klokNul)) eigenNul = start;   // de eerste laag bepaalt waar de lus begint
                const n = Math.round(D * c.sampleRate);
                rec.bezig = { start, einde: start + D, L: new Float32Array(n), R: new Float32Array(n) };
                opKnop.classList.add('aan'); opKnop.textContent = '■ Bezig, stopt aan het eind van de lus'; melding('Wacht op het begin van de lus, dan ' + st.maten + ' ' + (st.maten === 1 ? 'maat' : 'maten') + ' opnemen. Speel.');
                tikOpname();
            }
            function tikOpname() { if (!rec.bezig) return; const b = rec.bezig; const nu = c.currentTime; if (nu < b.start) melding('Nog ' + (b.start - nu).toFixed(1) + ' s, dan begint de opname.'); else melding('Opnemen: nog ' + Math.max(0, b.einde - nu).toFixed(1) + ' s.'); setTimeout(tikOpname, 150); }
            function rondAf() {
                const b = rec.bezig; if (!b) return; rec.bezig = null;
                opKnop.classList.remove('aan'); opKnop.textContent = '● Laag opnemen';
                let piek = 0; for (let i = 0; i < b.L.length; i++) piek = Math.max(piek, Math.abs(b.L[i]), Math.abs(b.R[i]));
                if (piek < 0.004) { melding('Er kwam niets binnen: de laag is niet gemaakt. Speel iets (theremin, Orkest, gitaar) of kies de microfoon als bron.'); return; }
                // een korte in- en uitfade aan de randen, dan tikt de lus niet
                const n = b.L.length, f = Math.min(256, n >> 2); for (let i = 0; i < f; i++) { const w = i / f; b.L[i] *= w; b.R[i] *= w; b.L[n - 1 - i] *= w; b.R[n - 1 - i] *= w; }
                const buf = c.createBuffer(2, n, c.sampleRate); buf.copyToChannel(b.L, 0); buf.copyToChannel(b.R, 1);
                const naam = 'Laag ' + (lagen.length + 1) + (st.bron === 'mic' ? ' (microfoon)' : ''); const l = nieuweLaag(buf, naam);
                melding('Laag ' + lagen.length + ' loopt mee. Neem er nog een op, of zet alles naar sporen.');
                if (st.doorgaan) startOpname();
            }

            // ---------------------------------------------------------------- toeval: drie stemmen die zelf spelen, in de toonsoort
            const STEMMEN = [['drone', 'Drone', 'Lange grondtonen en kwinten, het fundament'], ['melodie', 'Melodie', 'Een lijn door de toonladder, stap voor stap met af en toe een sprong, rust op de grondtoon'], ['pols', 'Pols', 'Korte tonen op de tellen, uit het akkoord']];
            const motoren = {}; let toevalTimer = null; const gepland = {};
            const motorVoor = (id) => { const s = st.stemmen[id]; if (!motoren[id] || motoren[id].c !== c) { if (!SWT.maakOrkestMotor) return null; motoren[id] = SWT.maakOrkestMotor(host, {}); } const m = motoren[id]; if (m.st.instrument !== s.instrument) m.kies(s.instrument); m.zetVolume && m.zetVolume(s.volume); return m; };
            const akkoordVan = (maat, grond, ladder) => { const tr = T() ? T().akkoordenIn(grond, ladder) : []; if (!tr.length) return [grond + 48, grond + 55]; const volg = [0, 5, 3, 4, 0, 3, 4, 4]; const a = tr[volg[maat % volg.length] % tr.length]; return a.noten.map(n => n + 12); };
            function planToeval(lusStart) {
                const D = lusDuur(); const sl = slag(); const { grond, ladder: l0 } = ts(); const ladder = kiesLadder(l0); const Th = T();
                const toeval = maakToeval(st.zaad * 131 + Math.round(lusStart / D));
                STEMMEN.forEach(([id]) => {
                    const s = st.stemmen[id]; if (!s.aan) return; const m = motorVoor(id); if (!m) return;
                    if (id === 'drone') {
                        for (let maat = 0; maat < st.maten; maat++) { if (toeval() > s.kans) continue; const ak = akkoordVan(maat, grond, ladder); const t = lusStart + maat * 4 * sl; m.speelOp(ak[0] - 12, 0.5, t, 4 * sl - 0.05); if (toeval() < s.dicht + 0.3) m.speelOp(ak[0] - 12 + 7, 0.35, t, 4 * sl - 0.05); if (toeval() < s.dicht) m.speelOp(ak[2] || ak[0], 0.3, t + 2 * sl, 2 * sl - 0.05); }
                    } else if (id === 'melodie') {
                        let noot = grond + 60; let t = lusStart; const einde = lusStart + D;
                        while (t < einde - 0.01) {
                            const maat = Math.floor((t - lusStart) / (4 * sl)); const ak = akkoordVan(maat, grond, ladder);
                            const duur = [0.5, 1, 1, 2][Math.floor(toeval() * 4)] * sl * (toeval() < s.dicht ? 0.5 : 1);
                            if (toeval() < s.kans) {
                                const sprong = toeval() < 0.25 ? (toeval() < 0.5 ? 2 : -2) : (toeval() < 0.5 ? 1 : -1);
                                let kand = noot; for (let i = 0; i < Math.abs(sprong); i++) kand = Th.naarLadder(kand + Math.sign(sprong), grond, ladder) === kand ? kand + Math.sign(sprong) * 2 : Th.naarLadder(kand + Math.sign(sprong), grond, ladder);
                                if (kand < grond + 55) kand += 12; if (kand > grond + 79) kand -= 12;
                                if (toeval() < 0.35) { const dichtst = ak.map(x => x + 12).reduce((a, b) => Math.abs(b - kand) < Math.abs(a - kand) ? b : a); kand = dichtst; }   // af en toe naar een akkoordtoon
                                noot = kand; m.speelOp(noot, 0.55 + 0.3 * toeval(), t, Math.max(0.1, duur - 0.04));
                            }
                            t += duur;
                        }
                        if (toeval() < 0.6) m.speelOp(grond + 60, 0.6, lusStart + D - sl, sl - 0.05);   // rust op de grondtoon aan het eind
                    } else if (id === 'pols') {
                        const stap = sl / 2; for (let t = 0; t < D - 0.01; t += stap) { const opTel = Math.round(t / sl) * sl === t; if (toeval() > (opTel ? s.kans : s.kans * s.dicht)) continue; const maat = Math.floor(t / (4 * sl)); const ak = akkoordVan(maat, grond, ladder); const n = ak[Math.floor(toeval() * ak.length)] + (toeval() < 0.3 ? 12 : 0); m.speelOp(n, opTel ? 0.7 : 0.45, lusStart + t, stap * 0.8); }
                    }
                });
            }
            function toevalTik() {
                const D = lusDuur(); const nu = c.currentTime; const n0 = nul();
                const volgende = n0 + Math.ceil((nu + 0.15 - n0) / D) * D;
                const sleutel = Math.round(volgende * 1000);
                if (volgende - nu < 0.6 && !gepland[sleutel]) { Object.keys(gepland).forEach(x => { if (+x < sleutel - 1) delete gepland[x]; }); gepland[sleutel] = true; planToeval(volgende); }
                // de eerste keer: ook de rest van de lopende lus
                if (!toevalTik.eerste) { toevalTik.eerste = true; const start = volgende - D; if (nu - start < D * 0.5) planToeval(start); }
            }
            const zetToeval = () => { const iets = STEMMEN.some(([id]) => st.stemmen[id].aan); if (iets && !toevalTimer) { toevalTik.eerste = false; toevalTimer = setInterval(toevalTik, 100); toevalTik(); } if (!iets && toevalTimer) { clearInterval(toevalTimer); toevalTimer = null; Object.values(motoren).forEach(m => m.allesUit && m.allesUit()); } };

            // ---------------------------------------------------------------- scherm
            const melding = (t) => { status.textContent = t; };
            // 1 lus
            const m1 = host.module(rooster, { id: 'lus', nr: '1', naam: 'Lus', uitleg: 'De lengte van de lus, op het tempo en de klok van de studio. Lagen en toeval lopen hier rond.' });
            const r1 = host.rij(m1);
            host.keuze(r1, [[1, '1 maat'], [2, '2 maten'], [4, '4 maten'], [8, '8 maten']], st.maten, v => { st.maten = +v; bewaar(); allesOpnieuw(); Object.keys(gepland).forEach(x => delete gepland[x]); tekenKop(); }, 'Hoe lang de lus is');
            const loopKnop = host.schakel(r1, 'Loopt', true, (aan) => { lopen = aan; allesOpnieuw(); }, 'De lagen laten lopen of stilzetten');
            const tempoInfo = el('span', 'swtklein'); r1.appendChild(tempoInfo);
            const balk = el('div', 'lpbalk'); const kop = el('i'); balk.appendChild(kop); m1.appendChild(balk);
            const tekenKop = () => { tempoInfo.textContent = Math.round(host.bpm()) + ' bpm, lus ' + lusDuur().toFixed(1) + ' s'; };
            let raf; const loop = () => { if (!k.modal.isConnected) return; kop.style.left = (plekInLus() * 100) + '%'; balk.classList.toggle('opname', !!rec.bezig && c.currentTime >= rec.bezig.start); raf = requestAnimationFrame(loop); }; loop(); tekenKop();
            const r1b = host.rij(m1, 'Klinkt via'); const via = document.createElement('select'); via.title = 'Rechtstreeks, of door een spoor van de DAW: dan werken de inserts van dat spoor op alle lagen'; r1b.appendChild(via);
            const vulVia = () => { via.innerHTML = ''; via.add(new Option('Rechtstreeks', '')); if (SWT.daw) SWT.daw.project.sporen.forEach(sp => via.add(new Option('Spoor: ' + sp.naam, sp.id))); via.value = (st.via && SWT.daw && SWT.daw.spoor(st.via)) ? st.via : ''; };
            vulVia(); via.onchange = () => { st.via = via.value || null; bewaar(); naarUitgang(); };
            host.knopje(r1b, 'Volume', 0, 1.2, 0.01, st.volume, v => { st.volume = v; uit.gain.setTargetAtTime(v, c.currentTime, 0.02); bewaar(); }, '', 'Volume van alle lagen samen');

            // 2 opnemen
            const m2 = host.module(rooster, { id: 'opnemen', nr: '2', naam: 'Laag opnemen', uitleg: 'Speel op de theremin, het Orkest, je gitaar of microKORG, met effecten en al. De opname begint bij het begin van de lus en duurt precies één lus; daarna loopt de laag mee.' });
            const r2 = host.rij(m2);
            host.keuze(r2, [['alles', 'Alles wat klinkt (instrumenten, effecten)'], ['mic', 'Microfoon of ingang']], st.bron, async v => { st.bron = v; bewaar(); if (v === 'mic') { if (await micAan()) zetBron(); } else zetBron(); }, 'Wat er wordt opgenomen');
            const opKnop = el('button', 'mini groot', '● Laag opnemen'); opKnop.onclick = () => { if (rec.bezig) { rec.bezig = null; opKnop.classList.remove('aan'); opKnop.textContent = '● Laag opnemen'; melding('Opname afgebroken.'); } else startOpname(); }; r2.appendChild(opKnop);
            host.schakel(r2, 'Doorgaan', !!st.doorgaan, (aan) => { st.doorgaan = aan; bewaar(); }, 'Na elke lus meteen de volgende laag opnemen, tot je het uitzet');
            const status = el('p', 'swtstatus', 'Kies een lengte, speel iets, en druk op Laag opnemen.'); m2.appendChild(status);

            // 3 lagen
            const m3 = host.module(rooster, { id: 'lagen', nr: '3', naam: 'Lagen', breed: true, uitleg: 'Elke laag loopt mee. Volume, pan, stil, een effect erop (met knoppen), omkeren, of weg.' });
            const lagenLijst = el('div', 'lplagen'); m3.appendChild(lagenLijst);
            function tekenLagen() {
                lagenLijst.innerHTML = '';
                if (!lagen.length) { lagenLijst.appendChild(el('p', 'swtklein', 'Nog geen lagen. Neem er een op, of zet een toeval-stem aan en vang hem.')); return; }
                lagen.forEach((l, i) => {
                    const rij = el('div', 'lplaag'); rij.style.setProperty('--lk', l.kleur);
                    const naam = el('b', '', l.naam); naam.contentEditable = 'true'; naam.spellcheck = false; naam.onblur = () => { l.naam = naam.textContent.trim() || l.naam; }; rij.appendChild(naam);
                    host.knopje(rij, 'Volume', 0, 1.2, 0.01, l.volume, v => { l.volume = v; l.gain.gain.setTargetAtTime(v, c.currentTime, 0.02); }, '', 'Volume van deze laag');
                    host.knopje(rij, 'Pan', -1, 1, 0.01, l.pan.pan.value, v => { l.pan.pan.setTargetAtTime(v, c.currentTime, 0.02); }, '', 'Links of rechts');
                    host.schakel(rij, 'Stil', l.stil, (aan) => { l.stil = aan; if (aan) stopLaag(l); else if (lopen) speelLaag(l); }, 'Deze laag even niet');
                    const b = el('button', 'mini', 'Omkeren'); b.title = 'De laag achterstevoren'; b.onclick = () => { const nb = c.createBuffer(l.buffer.numberOfChannels, l.buffer.length, c.sampleRate); for (let ch = 0; ch < nb.numberOfChannels; ch++) { const d = l.buffer.getChannelData(ch); const o = nb.getChannelData(ch); for (let j = 0; j < d.length; j++) o[j] = d[d.length - 1 - j]; } l.buffer = nb; if (lopen && !l.stil) speelLaag(l); }; rij.appendChild(b);
                    // effecten op de laag
                    const fx = el('div', 'lpfx'); (l.inserts || []).forEach((ins, idx) => { const def = SWT.INSERTS[ins.id]; if (!def) return; const vak = el('span', 'lpfxvak'); vak.appendChild(el('b', '', def.naam)); Object.entries(def.params).forEach(([key, pd]) => { if (pd.type) return; host.knopje(vak, pd.label, pd.min, pd.max, pd.stap, ins.p[key] === undefined ? pd.standaard : ins.p[key], v => { ins.p[key] = v; const n = l.keten.find(x => x.idx === idx); if (n) n.zet(key, v); }, pd.eenheid, pd.label); }); const weg = el('button', 'mini', '×'); weg.title = 'Dit effect weg'; weg.onclick = () => { l.inserts.splice(idx, 1); bouwKeten(l); tekenLagen(); }; vak.appendChild(weg); fx.appendChild(vak); });
                    const se = document.createElement('select'); se.title = 'Een effect op deze laag'; se.add(new Option('+ Effect', '')); (SWT.insertLijst ? SWT.insertLijst() : []).forEach(x => { if (x.id !== 'stapjes') se.add(new Option(x.naam, x.id)); }); se.onchange = () => { const id = se.value; se.value = ''; if (!id) return; const p = {}; Object.entries(SWT.INSERTS[id].params).forEach(([key, pd]) => { if (!pd.type) p[key] = pd.standaard; }); l.inserts.push({ id, p }); bouwKeten(l); tekenLagen(); }; fx.appendChild(se);
                    rij.appendChild(fx);
                    const x = el('button', 'mini', 'Weg'); x.title = 'Deze laag weghalen'; x.onclick = () => wisLaag(l); rij.appendChild(x);
                    lagenLijst.appendChild(rij);
                });
            }
            tekenLagen();

            // 4 toeval
            const m4 = host.module(rooster, { id: 'toeval', nr: '4', naam: 'Toeval', breed: true, uitleg: 'Drie stemmen die zelf spelen, altijd in de toonsoort van je nummer en op de lus. Kans: hoe vaak ze iets doen. Dicht: hoeveel. Bevalt het, vang het in een laag; Nieuw geeft een ander toeval.' });
            const r4 = host.rij(m4);
            const nieuwKnop = el('button', 'mini', 'Nieuw toeval'); nieuwKnop.title = 'Een ander zaad: de stemmen verzinnen iets nieuws'; nieuwKnop.onclick = () => { st.zaad = Math.floor(Math.random() * 10000); bewaar(); Object.keys(gepland).forEach(x => delete gepland[x]); Object.values(motoren).forEach(m => m.allesUit && m.allesUit()); toevalTik.eerste = false; }; r4.appendChild(nieuwKnop);
            const vang = el('button', 'mini', 'Vang in een laag'); vang.title = 'Neem precies één lus van wat nu klinkt (de toeval-stemmen en wat je zelf speelt) op als laag'; vang.onclick = () => { st.bron = 'alles'; zetBron(); startOpname(); }; r4.appendChild(vang);
            const tsInfo = el('span', 'swtklein'); r4.appendChild(tsInfo); const tekenTs = () => { const t = ts(); tsInfo.textContent = 'Toonsoort: ' + (T() ? T().NAMEN[t.grond] : t.grond) + ' ' + t.ladder + ' (uit het nummer).'; }; tekenTs();
            const stemmenVak = el('div', 'lpstemmen'); m4.appendChild(stemmenVak);
            const stemKnoppen = {};
            STEMMEN.forEach(([id, naam, uitleg]) => {
                const s = st.stemmen[id]; const vak = el('div', 'lpstem'); const kopje = el('div', 'lpstemkop'); vak.appendChild(kopje);
                stemKnoppen[id] = host.schakel(kopje, naam, s.aan, (aan) => { s.aan = aan; bewaar(); zetToeval(); if (!aan && motoren[id]) motoren[id].allesUit(); }, uitleg);
                const se = document.createElement('select'); se.title = 'Welk instrument van het Orkest deze stem speelt';
                if (SWT.orkestInstrumenten) (SWT.orkestGroepen || []).forEach(gr => { const og = document.createElement('optgroup'); og.label = gr; Object.values(SWT.orkestInstrumenten).filter(x => x.groep === gr).forEach(x => og.appendChild(new Option(x.naam, x.id))); se.appendChild(og); });
                se.value = s.instrument; if (se.selectedIndex < 0 && se.options.length) se.selectedIndex = 0; se.onchange = () => { s.instrument = se.value; bewaar(); if (motoren[id]) { motoren[id].allesUit(); motoren[id].kies(s.instrument); } }; kopje.appendChild(se);
                const kn = el('div', 'lpstemknoppen'); vak.appendChild(kn);
                host.knopje(kn, 'Kans', 0, 1, 0.01, s.kans, v => { s.kans = v; bewaar(); }, '', 'Hoe vaak deze stem iets doet');
                host.knopje(kn, 'Dicht', 0, 1, 0.01, s.dicht, v => { s.dicht = v; bewaar(); }, '', 'Hoeveel noten: van schaars tot druk');
                host.knopje(kn, 'Volume', 0, 1, 0.01, s.volume, v => { s.volume = v; bewaar(); if (motoren[id] && motoren[id].zetVolume) motoren[id].zetVolume(v); }, '', 'Hoe hard deze stem klinkt');
                stemmenVak.appendChild(vak);
            });
            zetToeval();

            // 5 naar arrangement
            const m5 = host.module(rooster, { id: 'arrangement', nr: '5', naam: 'Naar arrangement', uitleg: 'Elke laag wordt een pad en een eigen spoor op de tijdlijn, op de plek van de speelkop. Daar knip, schuif en mix je verder.' });
            const r5 = host.rij(m5);
            const alleKnop = el('button', 'mini groot', 'Alle lagen naar sporen'); alleKnop.onclick = () => { if (!lagen.length) { melding('Er zijn nog geen lagen.'); return; } lagen.forEach(l => { try { host.naarPad(l.buffer, l.naam); } catch (e) { console.warn(e); } }); melding(lagen.length + ' ' + (lagen.length === 1 ? 'laag' : 'lagen') + ' naar pads en sporen gezet. Sluit dit venster en bouw je arrangement op de tijdlijn.'); }; r5.appendChild(alleKnop);
            const eenKnop = el('button', 'mini', 'Laatste laag naar spoor'); eenKnop.onclick = () => { const l = lagen[lagen.length - 1]; if (!l) { melding('Er zijn nog geen lagen.'); return; } try { host.naarPad(l.buffer, l.naam); } catch (e) {} melding(l.naam + ' staat op een pad en een spoor.'); }; r5.appendChild(eenKnop);
            const mix = el('button', 'mini', 'Alles samen als één pad'); mix.title = 'Alle lagen gemengd tot één geluid van één lus'; mix.onclick = () => { if (!lagen.length) { melding('Er zijn nog geen lagen.'); return; } const n = Math.round(lusDuur() * c.sampleRate); const buf = c.createBuffer(2, n, c.sampleRate); const L = buf.getChannelData(0), R = buf.getChannelData(1); lagen.forEach(l => { if (l.stil) return; const a = l.buffer.getChannelData(0), b = l.buffer.numberOfChannels > 1 ? l.buffer.getChannelData(1) : a; const p = l.pan.pan.value; const gl = l.volume * Math.min(1, 1 - p), gr = l.volume * Math.min(1, 1 + p); for (let i = 0; i < n && i < a.length; i++) { L[i] += a[i] * gl; R[i] += b[i] * gr; } }); let piek = 0; for (let i = 0; i < n; i++) piek = Math.max(piek, Math.abs(L[i]), Math.abs(R[i])); if (piek > 0.95) { const f = 0.95 / piek; for (let i = 0; i < n; i++) { L[i] *= f; R[i] *= f; } } try { host.naarPad(buf, 'Live Performer mix'); } catch (e) {} melding('De mix staat op een pad en een spoor.'); }; r5.appendChild(mix);

            const sporenLuister = SWT.daw ? SWT.daw.luister((wat) => { if (wat === 'sporen' || wat === 'project') { vulVia(); naarUitgang(); tekenTs(); } }) : null;
            const weg = host.sluitBij('liveperformer', k, () => {
                lagen.forEach(stopLaag); lagen.forEach(l => (l.keten || []).forEach(x => { try { x.weg && x.weg(); } catch (e) {} }));
                if (toevalTimer) clearInterval(toevalTimer); Object.values(motoren).forEach(m => { try { m.vernietig(); } catch (e) {} });
                if (rec.proc) { try { rec.proc.disconnect(); rec.stil.disconnect(); if (rec.bronNode) rec.bronNode.disconnect(rec.proc); } catch (e) {} } if (rec.micStream) rec.micStream.getTracks().forEach(t => t.stop());
                try { uit.disconnect(); } catch (e) {} if (sporenLuister) sporenLuister();
            });
            const klinkt = () => { const r = []; const n = lagen.filter(l => !l.stil && l.bron).length; if (lopen && n) r.push('Live Performer: ' + n + (n === 1 ? ' laag' : ' lagen')); const aan = STEMMEN.filter(([id]) => st.stemmen[id].aan).map(([, naam]) => naam.toLowerCase()); if (aan.length) r.push('Live Performer toeval: ' + aan.join(', ')); if (rec.bezig) r.push('Live Performer: opname'); return r; };
            const stil = () => { lopen = false; loopKnop.classList.remove('aan'); lagen.forEach(stopLaag); STEMMEN.forEach(([id]) => { st.stemmen[id].aan = false; if (stemKnoppen[id]) stemKnoppen[id].classList.remove('aan'); }); bewaar(); zetToeval(); Object.values(motoren).forEach(m => m.allesUit && m.allesUit()); if (rec.bezig) { rec.bezig = null; opKnop.classList.remove('aan'); opKnop.textContent = '● Laag opnemen'; } melding('Alles stil. Zet Loopt weer aan om de lagen te horen.'); };
            return { st, lagen, nieuweLaag, startOpname, lusDuur, planToeval, motoren, klinkt, stil, noteOn() {}, noteOff() {}, sluit: weg };
        }
    });
})();
