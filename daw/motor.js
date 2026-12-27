'use strict';
/* De DAW-motor van Sisters with Transistors.

   Geen scherm, alleen het project, de klok, de sporen en de export. Het paneel
   (paneel.js) tekent en bedient; de motor speelt. Zo kan de motor later ook in
   een plugin buiten de browser draaien.

   Het project:
     sporen: [{ id, naam, soort: 'audio' | 'patroon' | 'noten', kleur, volume, pan, mute, solo,
                fx: { galm, echo, filter, vervorm }, groep (patroon), instrument (noten), pad (noten op een pad),
                clips: [{ id, start, lengte, pad (audio), vak (patroon), noten: [{ t, noot, duur, kracht }] (noten) }] }]
     Tijd staat in tellen (kwartnoten), vanaf 0. Een maat is vier tellen.

   Alles wat klinkt gaat door de bus van zijn spoor: effecten, volume, pan, meter,
   en dan naar de uitgang van de studio. */
(function () {
    const OPSLAG = 'swt-daw-project';
    const KLEUREN = ['#c8412d', '#d9a531', '#2f6fb5', '#3b9a5a', '#8a5fb0', '#e07e1a', '#1f8a8a', '#b5476b'];
    let volgendId = 1;
    const id = () => 'x' + Date.now().toString(36) + (volgendId++);

    function leegProject() {
        return { versie: 1, naam: 'Mijn nummer', toonsoort: { grond: 9, ladder: 'mineur' }, lus: { aan: false, van: 0, tot: 16 }, raster: 1, metronoom: false, rekken: true, sporen: [] };
    }

    const D = {
        project: leegProject(),
        speelt: false, neemtOp: false,
        luisteraars: new Set(),
        bussen: {},           // spoor-id -> bus
        meld(wat) { this.luisteraars.forEach(f => { try { f(wat); } catch (e) { console.warn('daw', e); } }); },
        luister(fn) { this.luisteraars.add(fn); return () => this.luisteraars.delete(fn); },

        // ------------------------------------------------------------ project
        bewaar() { try { this.project.tempo = bpm; } catch (e) {} try { localStorage.setItem(OPSLAG, JSON.stringify(this.project)); } catch (e) {} },
        laad() {
            try { const p = JSON.parse(localStorage.getItem(OPSLAG) || 'null'); if (p && p.sporen) { this.project = Object.assign(leegProject(), p); this._zetTempo(p.tempo); } } catch (e) {}
            return this.project;
        },
        // 27-12-2026: het tempo hoort bij het nummer
        _zetTempo(t) { if (!(t >= 40 && t <= 220)) return; const e = document.getElementById('bpm'); if (e) { e.value = t; e.dispatchEvent(new Event('change', { bubbles: true })); } bpm = t; },
        nieuw() { this.stop(); Object.keys(this.bussen).forEach(k => this._wegBus(k)); this.project = leegProject(); this.bewaar(); this.meld('project'); },
        // 27-12-2026: alles in een bestand: de tijdlijn, en de pads met hun geluid, ritmes en tempo
        alsBestand() { this.bewaar(); return JSON.stringify(projectGegevens()); },
        uitBestand(tekst) { const j = JSON.parse(tekst); if (!j.project || !j.project.sporen) throw new Error('geen nummer'); this.stop(); Object.keys(this.bussen).forEach(k => this._wegBus(k)); this.project = Object.assign(leegProject(), j.project); this._zetTempo(j.project.tempo); this.bewaar(); this.meld('project'); },
        spoor(sid) { return this.project.sporen.find(s => s.id === sid); },
        clipVan(cid) { for (const s of this.project.sporen) { const c = s.clips.find(x => x.id === cid); if (c) return { spoor: s, clip: c }; } return null; },
        nieuwSpoor(soort, extra) {
            const p = this.project; const n = p.sporen.length;
            const s = Object.assign({ id: id(), naam: { audio: 'Geluid', patroon: 'Patroon', noten: 'Melodie' }[soort] + ' ' + (n + 1), soort, kleur: KLEUREN[n % KLEUREN.length], volume: 0.8, pan: 0, mute: false, solo: false, fx: { galm: 0, echo: 0, filter: 1, vervorm: 0 }, clips: [] }, extra || {});
            if (soort === 'noten' && !s.instrument) s.instrument = 'stemkast';
            p.sporen.push(s); this.bewaar(); this.meld('sporen'); return s;
        },
        wisSpoor(sid) { const p = this.project; p.sporen = p.sporen.filter(s => s.id !== sid); this._wegBus(sid); if (this._motoren[sid]) { this._motoren[sid].vernietig(); delete this._motoren[sid]; } this.bewaar(); this.meld('sporen'); },
        zetSpoor(sid, wijzig) { const s = this.spoor(sid); if (!s) return; Object.assign(s, wijzig); if (wijzig.fx) s.fx = Object.assign({}, s.fx, wijzig.fx); this._zetBus(s); this.bewaar(); this.meld('mixer'); },
        nieuweClip(sid, clip) {
            const s = this.spoor(sid); if (!s) return null;
            const c = Object.assign({ id: id(), start: 0, lengte: 4 }, clip);
            c.start = Math.max(0, this.opRaster(c.start)); if (s.soort === 'noten' && !c.noten) c.noten = [];
            s.clips.push(c); this.bewaar(); this.meld('clips'); return c;
        },
        zetClip(cid, wijzig) { const v = this.clipVan(cid); if (!v) return; Object.assign(v.clip, wijzig); this.bewaar(); this.meld('clips'); },
        wisClip(cid) { this.project.sporen.forEach(s => { s.clips = s.clips.filter(c => c.id !== cid); }); this.bewaar(); this.meld('clips'); },
        kopieerClip(cid, naarStart) { const v = this.clipVan(cid); if (!v) return null; const c = JSON.parse(JSON.stringify(v.clip)); c.id = id(); c.start = naarStart === undefined ? v.clip.start + v.clip.lengte : this.opRaster(naarStart); v.spoor.clips.push(c); this.bewaar(); this.meld('clips'); return c; },
        opRaster(tel) { const r = this.project.raster || 1; return Math.round(tel / r) * r; },
        lengte() { let eind = 0; this.project.sporen.forEach(s => s.clips.forEach(c => { eind = Math.max(eind, c.start + c.lengte); })); return eind; },

        // ------------------------------------------------------------ geluiden op de maat
        // Een pad op de tijdlijn zetten. Met rekken aan wordt het geluid op een muzikale
        // lengte gezet (een halve tel, 1, 2, 3, 4, 6, 8, 12 of 16 tellen), zonder dat de
        // toonhoogte verandert. Het origineel blijft bewaard (Terug op het pad).
        lengteInTellen(i) { const p = pads[i]; if (!p || !p.buffer) return 4; const tellen = p.buffer.duration / slagDuur(); const opties = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32]; return opties.reduce((a, b) => Math.abs(b - tellen) < Math.abs(a - tellen) ? b : a, 1); },
        zetOpMaat(i) {
            const p = pads[i]; if (!p || !p.buffer) return null;
            const doel = this.lengteInTellen(i); const huidig = p.buffer.duration / slagDuur();
            if (Math.abs(huidig - doel) / doel < 0.02) return { tellen: doel, gerekt: false };
            const res = flexOpDeMaat(i, doel * slagDuur());
            if (!res) return { tellen: doel, gerekt: false };
            if (!p.flexBron) p.flexBron = p.buffer;
            p.buffer = res.buffer; p.golfCache = null; p.bewaard = null;
            if (p.naam && !p.naam.endsWith(' (maat)')) p.naam += ' (maat)';
            try { tekenAlles(); bewaarAlles(); } catch (e) {}
            return { tellen: doel, gerekt: true, factor: doel / huidig };
        },
        voegGeluidToe(sid, i, tel) {
            const s = this.spoor(sid); if (!s || s.soort !== 'audio') return null;
            let tellen = this.lengteInTellen(i), gerekt = false;
            if (this.project.rekken) { const r = this.zetOpMaat(i); if (r) { tellen = r.tellen; gerekt = r.gerekt; } }
            const c = this.nieuweClip(sid, { start: tel, lengte: tellen, pad: i, herhaal: tellen, naam: (pads[i].naam || 'pad ' + (i + 1)) });
            if (c) c.gerekt = gerekt;
            return c;
        },

        // ------------------------------------------------------------ geluid: bussen per spoor
        _master() {
            const c = SWT.host.ctx();
            if (this._m && this._m.c === c) return this._m;
            const inn = c.createGain(); const an = c.createAnalyser(); an.fftSize = 1024;
            inn.connect(an); inn.connect(SWT.host.uitgang());
            const galm = SWT.host.galm(2.4); galm.connect(inn);
            const echo = c.createDelay(3); const terug = c.createGain(); terug.gain.value = 0.38; const kleur = c.createBiquadFilter(); kleur.type = 'lowpass'; kleur.frequency.value = 3500;
            echo.connect(kleur); kleur.connect(terug); terug.connect(echo); kleur.connect(inn);
            this._m = { c, inn, an, galm, echo };
            return this._m;
        },
        bus(s) {
            const c = SWT.host.ctx(); const m = this._master();
            let b = this.bussen[s.id];
            if (b && b.c === c) return b;
            const inn = c.createGain();
            const vervorm = c.createWaveShaper();
            const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.8;
            const vol = c.createGain(); const pan = c.createStereoPanner(); const an = c.createAnalyser(); an.fftSize = 512;
            const galm = c.createGain(), echo = c.createGain();
            inn.connect(vervorm); vervorm.connect(filter); filter.connect(vol); vol.connect(pan); pan.connect(an); pan.connect(m.inn);
            pan.connect(galm); galm.connect(m.galm); pan.connect(echo); echo.connect(m.echo);
            b = this.bussen[s.id] = { c, inn, vervorm, filter, vol, pan, an, galm, echo };
            this._zetBus(s);
            return b;
        },
        _zetBus(s) {
            const b = this.bussen[s.id]; if (!b) return; const c = b.c; const nu = c.currentTime;
            const hoorbaar = this.hoorbaar(s);
            b.vol.gain.setTargetAtTime(hoorbaar ? s.volume : 0, nu, 0.02);
            b.pan.pan.setTargetAtTime(s.pan || 0, nu, 0.02);
            const fx = s.fx || {};
            b.filter.frequency.setTargetAtTime(80 * Math.pow(2, (fx.filter === undefined ? 1 : fx.filter) * 8), nu, 0.03);
            b.galm.gain.setTargetAtTime(fx.galm || 0, nu, 0.03); b.echo.gain.setTargetAtTime((fx.echo || 0) * 0.7, nu, 0.03);
            const k = (fx.vervorm || 0) * 30; const n = 512, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cu[i] = k ? Math.tanh(x * (1 + k)) / Math.tanh(1 + k) : x; } b.vervorm.curve = cu;
            if (this._m) this._m.echo.delayTime.setTargetAtTime(Math.min(2.9, slagDuur() * 0.75), nu, 0.05);
        },
        _wegBus(sid) { const b = this.bussen[sid]; if (b) { try { b.pan.disconnect(); } catch (e) {} delete this.bussen[sid]; } },
        hoorbaar(s) { const solo = this.project.sporen.some(x => x.solo); return !s.mute && (!solo || s.solo); },
        // een spoor door een effect van een plugin leiden (bijvoorbeeld de Vormers): de bus gaat niet meer rechtstreeks naar de uitgang maar naar 'naar'
        routeer(id, naar) {
            const sp = this.project.sporen.find(x => x.id === id); if (!sp) return false;
            const b = this.bus(sp); const m = this._master();
            try { b.pan.disconnect(m.inn); } catch (e) {} if (b._om) { try { b.pan.disconnect(b._om); } catch (e) {} }
            b.pan.connect(naar); b._om = naar; return true;
        },
        ontroutes(id) { const b = this.bussen[id]; if (!b || !b._om) return; const m = this._master(); try { b.pan.disconnect(b._om); } catch (e) {} b._om = null; b.pan.connect(m.inn); },
        masterIn() { return this._master().inn; },
        zetAlleBussen() { this.project.sporen.forEach(s => { this.bus(s); this._zetBus(s); }); },
        niveau(sid) { const b = sid ? this.bussen[sid] : this._m; const an = b ? b.an : null; if (!an) return 0; const buf = new Float32Array(an.fftSize); an.getFloatTimeDomainData(buf); let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x)); return m; },

        // ------------------------------------------------------------ instrumenten voor notensporen
        // Elk melodiespoor met de Stemkast krijgt een eigen Stemkast-motor (zonder scherm), met een eigen klank.
        _motoren: {},
        instrument(s) {
            if (s.instrument === 'pad') return null;
            if ((s.instrument || 'stemkast') === 'stemkast' && SWT.maakStemkastMotor) {
                let m = this._motoren[s.id];
                if (!m || m.c !== SWT.host.ctx()) { m = this._motoren[s.id] = SWT.maakStemkastMotor(SWT.host, { uitgang: this.bus(s).inn }); m._klank = -1; }
                const k = s.klank || 0; if (m._klank !== k) { m.klank(k); m._klank = k; }
                return m;
            }
            if (String(s.instrument).startsWith('orkest:') && SWT.maakOrkestMotor) {   // een eigen Orkest-motor per spoor, zonder scherm
                let m = this._motoren[s.id];
                if (!m || m.c !== SWT.host.ctx() || !m.kies) { m = this._motoren[s.id] = SWT.maakOrkestMotor(SWT.host, { uitgang: this.bus(s).inn }); }
                const id = s.instrument.slice(7); if (m.st.instrument !== id) m.kies(id);
                return m;
            }
            const pid = s.instrument; let inst = SWT.open[pid];
            if (!inst) { SWT._stilOpenen = true; inst = SWT.openPlugin(pid); const el = document.getElementById(pid + 'Modal'); if (el) el.style.display = 'none'; }
            return inst;
        },
        // ------------------------------------------------------------ de klok
        _ankers: [],
        tijd(tel) { const a = this._anker; return a.tijd + (tel - a.tel) * slagDuur(); },
        positie() {
            if (!this.speelt) return this._stilPos || 0;
            const c = SWT.host.ctx(); const nu = c.currentTime;
            let a = this._ankers[0]; for (const x of this._ankers) if (x.tijd <= nu) a = x;
            return a.tel + (nu - a.tijd) / slagDuur();
        },
        zetPositie(tel) { this._stilPos = Math.max(0, tel); if (this.speelt) { this.stop(true); this.speel(tel); } this.meld('positie'); },
        speel(vanaf) {
            const c = SWT.host.ctx(); if (c.state === 'suspended') c.resume();
            if (this.speelt) return;
            this.zetAlleBussen();
            const start = vanaf === undefined ? (this._stilPos || 0) : vanaf;
            this._anker = { tel: start, tijd: c.currentTime + 0.08 }; this._ankers = [this._anker];
            this._planTel = start; this._slag = slagDuur();
            this.speelt = true;
            // de klok van de studio meelaten lopen, zodat de rest van de studio in de maat blijft
            try { if (!klokNul) klokNul = this._anker.tijd - start * slagDuur(); } catch (e) {}
            this._startMidden(start);
            this._timer = setInterval(() => this._lus(), 25);
            this._lus(); this.meld('transport');
        },
        stop(stil) {
            if (!this.speelt) return;
            this._stilPos = this.positie();
            clearInterval(this._timer); this._timer = null; this.speelt = false;
            Object.values(SWT.open).forEach(p => { if (p && p.allesUit) try { p.allesUit(); } catch (e) {} });
            Object.values(this._motoren).forEach(m => { try { m.allesUit(); } catch (e) {} });
            // 12-11-2026: geluiden van audiosporen stoppen ook, ook een geluid dat midden in een clip begon
            try { const nu = SWT.host.ctx().currentTime; this.project.sporen.forEach(sp => { if (sp.soort !== 'audio') return; sp.clips.forEach(c => { const pd = pads[c.pad]; if (pd && pd.bron) { try { pd.bron.stop(nu + 0.02); } catch (e) {} } }); }); } catch (e) {}
            if (this.neemtOp) this.stopOpname();
            if (!stil) this.meld('transport');
        },
        naarBegin() { this.zetPositie(this.project.lus.aan ? this.project.lus.van : 0); },
        _lus() {
            const c = SWT.host.ctx(); const nu = c.currentTime;
            // tempo veranderd tijdens het spelen: opnieuw ankeren, zodat er niets verspringt
            if (Math.abs(slagDuur() - this._slag) > 1e-6) { const pos = this.positie(); this._slag = slagDuur(); this._anker = { tel: pos, tijd: nu }; this._ankers = [this._anker]; this._planTel = pos + 0.001; this.project.sporen.forEach(s => this._zetBus(s)); }
            const lus = this.project.lus; const eind = this.lengte();
            let veilig = 0;
            while (this.tijd(this._planTel) < nu + 0.15 && veilig++ < 64) {
                let tot = this._planTel + 0.25;
                if (lus.aan && lus.tot > lus.van && tot > lus.tot) tot = lus.tot;
                this._plan(this._planTel, tot);
                this._planTel = tot;
                if (lus.aan && lus.tot > lus.van && this._planTel >= lus.tot - 1e-9) {
                    this._anker = { tel: lus.van, tijd: this.tijd(lus.tot) }; this._ankers.push(this._anker); if (this._ankers.length > 4) this._ankers.shift();
                    this._planTel = lus.van;
                }
            }
            if (!lus.aan && eind > 0 && this.positie() > eind + 2) { this.stop(); this._stilPos = 0; this.meld('einde'); }
        },
        _plan(a, b) {
            const p = this.project;
            // metronoom op elke tel
            if (p.metronoom) for (let t = Math.ceil(a - 1e-9); t < b; t++) { try { klikGeluid(this.tijd(t), t % 4 === 0); } catch (e) {} }
            p.sporen.forEach(s => {
                if (!this.hoorbaar(s)) return;
                s.clips.forEach(c => {
                    const eind = c.start + c.lengte; if (eind <= a || c.start >= b) return;
                    try { this['_plan_' + s.soort](s, c, a, b); } catch (e) { console.warn('daw plan', e); }
                });
            });
        },
        // Begin je midden in een geluidsclip, dan klinkt het geluid meteen vanaf die plek, niet pas bij de volgende herhaling.
        _startMidden(pos) {
            this.project.sporen.forEach(s => {
                if (s.soort !== 'audio' || !this.hoorbaar(s)) return;
                s.clips.forEach(c => {
                    if (c.pad === undefined || !pads[c.pad] || !pads[c.pad].buffer) return;
                    const h = c.herhaal || c.lengte; if (pos <= c.start || pos >= c.start + c.lengte) return;
                    const k = Math.floor((pos - c.start) / h); const t0 = c.start + k * h; if (Math.abs(pos - t0) < 1e-6) return;
                    const binnen = (pos - t0) * slagDuur(); const rest = Math.min(t0 + h, c.start + c.lengte) - pos;
                    if (binnen >= pads[c.pad].buffer.duration - 0.02) return;
                    speel(c.pad, this.tijd(pos), { doel: this.bus(s).inn, duur: rest * slagDuur(), offset: binnen, volume: c.volume === undefined ? 1 : c.volume });
                });
            });
        },
        _plan_audio(s, c, a, b) {
            if (c.pad === undefined || !pads[c.pad] || !pads[c.pad].buffer) return;
            const h = c.herhaal || c.lengte; const eind = c.start + c.lengte;
            for (let k = Math.max(0, Math.floor((a - c.start) / h) - 1); ; k++) {
                const t = c.start + k * h; if (t >= b || t >= eind) break; if (t < a - 1e-9) continue;
                const duur = Math.min(h, eind - t) * slagDuur();
                speel(c.pad, this.tijd(t), { doel: this.bus(s).inn, duur, volume: c.volume === undefined ? 1 : c.volume });
                this.meld({ klinkt: c.id, t: this.tijd(t) });
            }
        },
        _plan_patroon(s, c, a, b) {
            const g = groepen[s.groep]; if (!g) return;
            const per = stappenPerMaat(g); const stapTel = 4 / per;
            let ritme;
            if (!c.vak || c.vak === (g.ritmeVak || 'A')) ritme = ritmeVan(g);
            else { bewaarRitmeInVak(g); ritme = (ritmesVan(g)[c.vak]) || { maten: 1, rijen: {} }; }
            const totaal = per * (ritme.maten || 1); const eind = c.start + c.lengte;
            const k0 = Math.max(0, Math.ceil((a - c.start) / stapTel - 1e-9));
            for (let k = k0; ; k++) {
                const t = c.start + k * stapTel; if (t >= b - 1e-9 || t >= eind - 1e-9) break;
                const idx = k % totaal;
                padsVanGroep(s.groep).forEach(i => {
                    if (!pads[i].buffer || pads[i].stil) return;
                    const v = (ritme.rijen && ritme.rijen[i] && ritme.rijen[i][idx]) || 0;
                    if (v === 1 || (v === 2 && Math.random() < 0.5)) speel(i, this.tijd(t), { doel: this.bus(s).inn });
                });
                this.meld({ stap: c.id, idx, t: this.tijd(t) });
            }
        },
        _plan_noten(s, c, a, b) {
            const eind = c.start + c.lengte;
            c.noten.forEach(n => {
                const t = c.start + n.t; if (t < a - 1e-9 || t >= b - 1e-9 || n.t >= c.lengte || t >= eind) return;
                const duur = Math.min(n.duur, c.lengte - n.t) * slagDuur(); const tijd = this.tijd(t);
                if (s.instrument === 'pad') { if (s.pad !== undefined && pads[s.pad] && pads[s.pad].buffer) speel(s.pad, tijd, { halveTonen: n.noot - 60, duur, volume: n.kracht === undefined ? 0.85 : n.kracht, doel: this.bus(s).inn }); }
                else {
                    const inst = this.instrument(s); if (!inst) return;
                    if (inst.speelOp) inst.speelOp(n.noot, n.kracht === undefined ? 0.8 : n.kracht, tijd, duur);
                    else { const w = Math.max(0, (tijd - SWT.host.ctx().currentTime) * 1000); setTimeout(() => inst.noteOn && inst.noteOn(n.noot, n.kracht), w); setTimeout(() => inst.noteOff && inst.noteOff(n.noot), w + duur * 1000); }
                }
                this.meld({ noot: n.noot, spoor: s.id, t: tijd, duur });
            });
        },

        // ------------------------------------------------------------ opnemen van noten
        // Speel op je keyboard (of het schermklavier van een plugin) terwijl het nummer loopt:
        // de noten komen in een notenclip op het gekozen spoor, op de maat gezet.
        startOpname(sid) {
            const s = this.spoor(sid); if (!s || s.soort !== 'noten') return false;
            this.neemtOp = { sid, open: new Map(), clip: null };
            this._afMidi = SWT.midi.luister(e => {
                if (!this.neemtOp || !this.speelt) return;
                const pos = this.positie();
                if (e.soort === 'aan') this.neemtOp.open.set(e.noot, { t: pos, kracht: e.kracht });
                if (e.soort === 'uit' && this.neemtOp.open.has(e.noot)) {
                    const o = this.neemtOp.open.get(e.noot); this.neemtOp.open.delete(e.noot);
                    this._neemNoot(e.noot, o.t, Math.max(0.1, pos - o.t), o.kracht);
                }
            });
            if (!this.speelt) this.speel();
            this.meld('opname'); return true;
        },
        _neemNoot(noot, t, duur, kracht) {
            const s = this.spoor(this.neemtOp.sid); if (!s) return;
            const r = this.project.raster >= 1 ? 0.25 : this.project.raster;    // noten op zestienden
            const tq = Math.round(t / r) * r, dq = Math.max(r, Math.round(duur / r) * r);
            let c = s.clips.find(x => tq >= x.start && tq < x.start + x.lengte);
            if (!c) { const maat = Math.floor(tq / 4) * 4; c = this.nieuweClip(s.id, { start: maat, lengte: 4, noten: [], naam: 'Opname' }); }
            if (tq + dq > c.start + c.lengte) c.lengte = Math.ceil((tq + dq - c.start) / 4) * 4;
            c.noten.push({ t: tq - c.start, noot, duur: dq, kracht });
            this.bewaar(); this.meld('clips');
        },
        stopOpname() { if (this._afMidi) this._afMidi(); this._afMidi = null; this.neemtOp = false; this.meld('opname'); },

        // ------------------------------------------------------------ exporteren
        // Als midi: elk spoor een eigen spoor in het bestand (formaat 1).
        midi() {
            const tpq = 480; const ev = [];
            const sporen = this.project.sporen.map((s, nr) => {
                const lijst = [];
                const zet = (tel, noot, duur, kracht, kanaal) => { const a = Math.round(tel * tpq), b = Math.round((tel + duur) * tpq); lijst.push([a, 0x90 | kanaal, noot, Math.max(1, Math.min(127, Math.round((kracht || 0.8) * 127)))], [Math.max(a + 1, b), 0x80 | kanaal, noot, 0]); };
                s.clips.forEach(c => {
                    if (s.soort === 'noten') c.noten.forEach(n => { if (n.t < c.lengte) zet(c.start + n.t, n.noot, Math.min(n.duur, c.lengte - n.t), n.kracht, nr % 9); });
                    if (s.soort === 'audio') { const h = c.herhaal || c.lengte; for (let t = c.start; t < c.start + c.lengte; t += h) zet(t, 60, Math.min(h, c.start + c.lengte - t), 0.8, nr % 9); }
                    if (s.soort === 'patroon') { const g = groepen[s.groep]; if (!g) return; const per = stappenPerMaat(g); const r = (!c.vak || c.vak === g.ritmeVak) ? ritmeVan(g) : ((ritmesVan(g)[c.vak]) || { maten: 1, rijen: {} }); const tot = per * (r.maten || 1); padsVanGroep(s.groep).forEach((i, pi) => { for (let k = 0; k * 4 / per < c.lengte; k++) { const v = (r.rijen[i] || [])[k % tot]; if (v) zet(c.start + k * 4 / per, 36 + pi, 4 / per, v === 2 ? 0.5 : 0.9, 9); } }); }
                });
                return { naam: s.naam, lijst };
            });
            const vlq = (v) => { const r = [v & 0x7f]; while ((v >>= 7)) r.unshift((v & 0x7f) | 0x80); return r; };
            const spoorBytes = (naam, lijst, tempo) => {
                lijst.sort((x, y) => x[0] - y[0] || (x[1] < 0x90 ? -1 : 1)); const out = [];
                const tekst = Array.from(new TextEncoder().encode(naam)); out.push(0, 0xff, 0x03, ...vlq(tekst.length), ...tekst);
                if (tempo) { const us = Math.round(60000000 / (60 / slagDuur())); out.push(0, 0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 0xff, 0x58, 4, 4, 2, 24, 8); }
                let vorige = 0; lijst.forEach(([t, st, a, b]) => { out.push(...vlq(t - vorige), st, a & 127, b); vorige = t; }); out.push(0, 0xff, 0x2f, 0);
                return [0x4d, 0x54, 0x72, 0x6b, (out.length >>> 24) & 255, (out.length >> 16) & 255, (out.length >> 8) & 255, out.length & 255, ...out];
            };
            const delen = [spoorBytes(this.project.naam, [], true)].concat(sporen.map(s => spoorBytes(s.naam, s.lijst, false)));
            const n = delen.length;
            const kop = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, (n >> 8) & 255, n & 255, (tpq >> 8) & 255, tpq & 255];
            return new Uint8Array([].concat(kop, ...delen));
        },
        // Als wav: het nummer speelt één keer van begin tot eind en wordt opgenomen zoals je het hoort.
        async wav(voortgang) {
            const eind = this.lengte(); if (!eind) throw new Error('Het nummer is nog leeg.');
            const c = SWT.host.ctx(); const m = this._master(); this.stop();
            const lusWas = this.project.lus.aan; this.project.lus.aan = false;
            const proc = c.createScriptProcessor(4096, 2, 2); const L = [], R = []; let bezig = true;
            proc.onaudioprocess = (e) => { if (bezig) { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); } };
            const tap = c.createGain(); m.inn.connect(tap); tap.connect(proc); const stil = c.createGain(); stil.gain.value = 0; proc.connect(stil); stil.connect(c.destination);
            this.speel(0);
            const totaal = (eind + 2) * slagDuur() * 1000;
            await new Promise(res => { const t0 = performance.now(); const tik = setInterval(() => { const p = (performance.now() - t0) / totaal; if (voortgang) voortgang(Math.min(1, p)); if (p >= 1) { clearInterval(tik); res(); } }, 100); });
            bezig = false; this.stop(); this.project.lus.aan = lusWas;
            try { tap.disconnect(); proc.disconnect(); } catch (e) {}
            const n = L.reduce((a, x) => a + x.length, 0); const buf = c.createBuffer(2, n, c.sampleRate); let p = 0;
            L.forEach((x, k) => { buf.copyToChannel(x, 0, p); buf.copyToChannel(R[k], 1, p); p += x.length; });
            return naarWavStereo(buf);
        }
    };
    window.SWT = window.SWT || {};
    SWT.daw = D;
    D.laad();
    { const e = document.getElementById('bpm'); if (e) e.addEventListener('change', () => setTimeout(() => D.bewaar(), 0)); }
})();
