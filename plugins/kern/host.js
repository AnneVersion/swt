'use strict';
/* Sisters with Transistors, de plugin-basis.

   Elke plugin is een los bestand in deze map dat zich hier aanmeldt met
   SWT.registreer({ id, naam, pionier, uitleg, open }). De studio zet voor elke
   plugin een knop in het vak Spelen, en studio.html#<id> opent hem meteen.

   Plugins praten met de studio via SWT.host, niet rechtstreeks. Zo kan een
   plugin later ook buiten deze studio draaien (bijvoorbeeld als Web Audio
   Module), en blijft de studio zelf heel.

   Hier woont ook de midi-motor. Die blijft lopen als het venster van de
   midi-plugin dicht is, zodat je gewoon op je keyboard kunt blijven spelen. */

window.SWT = window.SWT || {};
SWT.plugins = SWT.plugins || [];
SWT.open = {};                      // id -> het open plugin-object (met noteOn/noteOff als het een instrument is)

SWT.registreer = function (p) {
    SWT.plugins.push(p);
    if (SWT._rekKlaar) SWT._maakKnop(p);
};

// ------------------------------------------------------------------ host
SWT.host = {
    ctx() { zorgCtx(); if (ctx.state === 'suspended') ctx.resume(); return ctx; },
    uitgang() { SWT.host.ctx(); return uitgang(); },
    galm(seconden) { SWT.host.ctx(); return maakGalm(seconden || 2); },
    // een effect tussen de uitgang (master) en de compressor: een plugin die alles vormt wat je hoort (Vormers).
    // Eén keten tegelijk; een tweede aanmelding komt achter de eerste.
    tussenvoegen(inn, uitNode) {
        SWT.host.ctx(); const m = uitgang(); if (!m || typeof compressor === 'undefined' || !compressor) return false;
        SWT._tussen = SWT._tussen || [];
        const laatste = SWT._tussen.length ? SWT._tussen[SWT._tussen.length - 1].uit : m;
        try { laatste.disconnect(); } catch (e) {}
        laatste.connect(inn); uitNode.connect(compressor); SWT._tussen.push({ inn, uit: uitNode }); return true;
    },
    weghalen(inn, uitNode) {
        const m = uitgang(); if (!m || !SWT._tussen) return;
        const i = SWT._tussen.findIndex(x => x.inn === inn); if (i < 0) return;
        const voor = i === 0 ? m : SWT._tussen[i - 1].uit, na = i === SWT._tussen.length - 1 ? compressor : SWT._tussen[i + 1].inn;
        try { voor.disconnect(); } catch (e) {} try { uitNode.disconnect(); } catch (e) {}
        voor.connect(na); SWT._tussen.splice(i, 1);
    },
    knop(def, waarde, bij) { const k = maakKnop(def, waarde, bij); return k; },
    slagDuur() { return slagDuur(); },
    bpm() { return 60 / slagDuur(); },
    klok() { zetKlokAan(); },
    volgendeTel(t, stap) { return volgendRoosterMet(t, stap); },
    nootNaam(n) { return nootNaam(n); },
    hint(tekst) { const h = document.getElementById('padHint'); if (h) h.textContent = tekst; },
    // Een opname (AudioBuffer) op het eerste lege pad zetten, met noten als pianorol.
    // noten: [{ t, noot, duur }] in seconden vanaf t0; de pianorol rekent in zestienden.
    naarPad(buf, naam, noten, t0, grond) {
        let md = null;
        if (noten && noten.length) md = SWT.host.pianorol(noten, t0, grond === undefined ? 60 : grond);
        let j = -1; for (let n = 0; n < AANTAL; n++) if (!pads[n].buffer) { j = n; break; } if (j < 0) j = doelPad();
        if (buf) pads[j].buffer = buf;
        pads[j].naam = naam; pads[j].midi = md; pads[j].keten = []; pads[j].effect = 'geen'; pads[j].bewaard = null; pads[j].pitch = 0;
        gekozen = j; tekenAlles(); bewaarAlles();
        return j;
    },
    // alleen de noten in de pianorol van het gekozen pad (of het eerste pad met geluid)
    notenNaarPad(noten, t0, grond) {
        let j = gekozen; if (j < 0 || !pads[j] || !pads[j].buffer) { j = -1; for (let n = 0; n < AANTAL; n++) if (pads[n].buffer) { j = n; break; } }
        if (j < 0) return -1;
        pads[j].midi = SWT.host.pianorol(noten, t0, grond === undefined ? 60 : grond);
        gekozen = j; tekenAlles(); bewaarAlles();
        return j;
    },
    pianorol(noten, t0, grond) {
        const T = slagDuur() / 4;
        const laatste = noten[noten.length - 1].t - t0;
        const maten = Math.min(8, Math.max(1, Math.ceil(laatste / (T * 16) + 0.01)));
        return {
            maten,
            noten: noten.map(n => ({
                stap: Math.round((n.t - t0) / T),
                noot: n.noot - grond,
                lengte: Math.max(1, Math.min(16, Math.round((n.duur || T) / T))),
                kracht: n.kracht === undefined ? 1 : n.kracht
            })).filter(n => n.stap >= 0 && n.stap < maten * 16)
        };
    },
    // Een standaard midi-bestand (formaat 0, één spoor), 480 ticks per kwart.
    midiBestand(noten, t0, naam) {
        const tpq = 480, bpm = 60 / slagDuur(), perSec = tpq * bpm / 60;
        const ev = [];
        noten.forEach(n => {
            const a = Math.max(0, Math.round((n.t - t0) * perSec));
            const b = Math.max(a + 1, Math.round((n.t - t0 + (n.duur || 0.25)) * perSec));
            const v = Math.max(1, Math.min(127, Math.round((n.kracht === undefined ? 0.8 : n.kracht) * 127)));
            ev.push([a, 0x90, n.noot, v], [b, 0x80, n.noot, 0]);
        });
        ev.sort((x, y) => x[0] - y[0] || (x[1] === 0x80 ? -1 : 1));
        const vlq = (v) => { const r = [v & 0x7f]; while ((v >>= 7)) r.unshift((v & 0x7f) | 0x80); return r; };
        const spoor = [];
        const tekst = Array.from(new TextEncoder().encode(naam || 'Sisters with Transistors'));
        spoor.push(0, 0xff, 0x03, ...vlq(tekst.length), ...tekst);
        const us = Math.round(60000000 / bpm);
        spoor.push(0, 0xff, 0x51, 0x03, (us >> 16) & 255, (us >> 8) & 255, us & 255);
        let vorige = 0;
        ev.forEach(([t, s, a, b]) => { spoor.push(...vlq(t - vorige), s, a & 127, b); vorige = t; });
        spoor.push(0, 0xff, 0x2f, 0x00);
        const kop = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (tpq >> 8) & 255, tpq & 255];
        const sk = [0x4d, 0x54, 0x72, 0x6b, (spoor.length >>> 24) & 255, (spoor.length >> 16) & 255, (spoor.length >> 8) & 255, spoor.length & 255];
        return new Uint8Array([...kop, ...sk, ...spoor]);
    },
    download(bytes, naam, soort) {
        const url = URL.createObjectURL(new Blob([bytes], { type: soort || 'application/octet-stream' }));
        const a = document.createElement('a'); a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    },
    // Een kast in de stijl van de studio: modal, houten kast, plaat met schroeven en kop.
    kast({ id, model, naar, breedte }) {
        const modal = document.createElement('div'); modal.id = id + 'Modal'; modal.className = 'synthmodal swtmodal';
        const kast = document.createElement('div'); kast.className = 'kast synthkast swtkast'; if (breedte) kast.style.width = 'min(' + breedte + 'px,100%)';
        const plaat = document.createElement('div'); plaat.className = 'plaat synthplaat swtplaat';
        plaat.innerHTML = '<span class="schroef lb"></span><span class="schroef rb"></span><span class="schroef lo"></span><span class="schroef ro"></span>' +
            '<div class="plaatkop"><span class="merk">Sisters with Transistors</span><span class="model"></span><span class="naar"></span><button class="mini sluitknop" title="Sluiten (Escape)">&times;</button></div>';
        plaat.querySelector('.model').textContent = model;
        plaat.querySelector('.naar').textContent = naar || '';
        kast.appendChild(plaat); modal.appendChild(kast); document.body.appendChild(modal);
        return { modal, kast, plaat, kop: plaat.querySelector('.plaatkop'), sluitknop: plaat.querySelector('.sluitknop') };
    },
    // Een module (blok) in een rooster, zoals in de Ciani-kast. Inklapbaar met een klik op de kop.
    module(rooster, { id, nr, naam, uitleg, breed }) {
        const m = document.createElement('div'); m.className = 'cmod swtmod' + (breed ? ' breed' : ''); m.dataset.id = id;
        const kop = document.createElement('div'); kop.className = 'ckop';
        kop.innerHTML = '<b></b><span></span><i class="klap" title="Inklappen of uitklappen">&#9662;</i>';
        kop.querySelector('b').textContent = nr || '';
        kop.querySelector('span').textContent = naam;
        if (uitleg) kop.title = uitleg;
        kop.querySelector('.klap').onclick = (e) => { e.stopPropagation(); m.classList.toggle('dicht'); };
        m.appendChild(kop);
        const inhoud = document.createElement('div'); inhoud.className = 'cinhoud'; m.appendChild(inhoud);
        rooster.appendChild(m);
        return inhoud;
    },
    rij(ouder, label) {
        const r = document.createElement('div'); r.className = 'crij';
        if (label) { const b = document.createElement('b'); b.textContent = label; r.appendChild(b); }
        ouder.appendChild(r); return r;
    },
    keuze(ouder, opties, waarde, bij, titel) {
        const se = document.createElement('select'); se.title = titel || '';
        opties.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; se.appendChild(o); });
        se.value = String(waarde); se.onchange = () => bij(se.value); ouder.appendChild(se); return se;
    },
    schakel(ouder, tekst, aan, bij, titel) {
        const b = document.createElement('button'); b.className = 'mini' + (aan ? ' aan' : ''); b.textContent = tekst; b.title = titel || '';
        b.onclick = () => { const nu = !b.classList.contains('aan'); b.classList.toggle('aan', nu); bij(nu, b); };
        ouder.appendChild(b); return b;
    },
    knopje(ouder, label, min, max, stap, waarde, bij, e, titel, namen) {
        const def = { label, min, max, stap, standaard: waarde, e: e || '' }; if (namen) def.namen = namen;
        const k = maakKnop(def, waarde, bij);
        k.classList.add('klein', 'cknop'); if (titel) k.title = titel; k.bij = bij; ouder.appendChild(k); return k;
    }
};

// ------------------------------------------------------------------ midi-motor
// Eén midi-toegang voor de hele studio. Plugins luisteren met SWT.midi.luister(fn);
// fn krijgt { soort, kanaal, noot, kracht, cc, waarde, programma, buiging, ruw, poort }.
SWT.midi = {
    toegang: null, fout: '', status: 'uit',
    kanaal: -1,                 // -1 = alle kanalen
    bestemming: 'auto',
    luisteraars: new Set(),
    uitPoort: null, inPoortId: 'alle', uitPoortId: '',
    vast: new Map(),            // noot -> bestemming (zodat noot uit naar hetzelfde instrument gaat)
    sustain: false, opgehouden: new Set(),
    opname: null,               // { start, noten: [], open: Map }
    laatste: [],                // de laatste noten, voor de rol
    luister(fn) { this.luisteraars.add(fn); return () => this.luisteraars.delete(fn); },
    async start() {
        if (this.toegang) return true;
        if (!navigator.requestMIDIAccess) { this.fout = 'Deze browser kent geen midi. Gebruik Chrome of Edge.'; this.status = 'fout'; this._meld(); return false; }
        try {
            this.toegang = await navigator.requestMIDIAccess({ sysex: false });
            this.toegang.onstatechange = () => { this._koppel(); this._meld(); };
            this.status = 'aan'; this._koppel(); this._meld();
            try { localStorage.setItem('swt-midi-aan', '1'); } catch (e) {}
            return true;
        } catch (e) {
            this.fout = 'Midi is niet toegestaan. Klik op het slotje links van het adres en zet MIDI-apparaten op Toestaan.';
            this.status = 'fout'; this._meld(); return false;
        }
    },
    ingangen() { return this.toegang ? [...this.toegang.inputs.values()] : []; },
    uitgangen() { return this.toegang ? [...this.toegang.outputs.values()] : []; },
    _koppel() {
        this.ingangen().forEach(p => { p.onmidimessage = (this.inPoortId === 'alle' || this.inPoortId === p.id) ? (e) => this._binnen(e, p) : null; });
        const uit = this.uitgangen();
        if (!this.uitPoortId && uit.length) { const gok = uit.find(p => !/wavetable|microsoft gs/i.test(p.name)); if (gok) this.uitPoortId = gok.id; }
        this.uitPoort = uit.find(p => p.id === this.uitPoortId) || null;
    },
    zetIn(id) { this.inPoortId = id; this._koppel(); this._meld(); },
    zetUit(id) { this.uitPoortId = id; this._koppel(); this._meld(); },
    stuur(bytes) { if (this.uitPoort) { try { this.uitPoort.send(bytes); return true; } catch (e) {} } return false; },
    // ---- usb-serieel: een instrument dat midi over zijn eigen usb-kabel stuurt, zoals de OpenTheremin V4.5
    //      (de midi-firmware van Dhamelincourt zendt noot, pitchbend en volume op 115200 of 31250 bps; de firmware van Gaudi zelf alleen tekstregels op 57600 bps). Web Serial, alleen Chrome en Edge.
    //      De berichten gaan dezelfde weg als die van een midi-ingang (_binnen), dus bestemming, opname en rol werken gewoon.
    serieel: { poort: null, lezer: null, baud: 115200, modus: 'midi', status: 'uit', fout: '', naam: 'USB-serieel', berichten: 0, laatsteMeld: 0, regel: '', laatsteRegel: '' },
    // modus 'midi': midibytes; modus 'tekst': regels (de standaardfirmware van Gaudi stuurt op 57600 bps OCT+1, OCT+0, OCT-1 en WAV=n)
    _regelFns: new Set(),
    opRegel(fn) { this._regelFns.add(fn); return () => this._regelFns.delete(fn); },
    _seriëleTekst(b) {
        const S = this.serieel;
        if (b === 10 || b === 13) { const r = S.regel.trim(); S.regel = ''; if (!r) return; S.berichten++; S.laatsteRegel = r; this._regelFns.forEach(fn => { try { fn(r); } catch (e) { console.warn(e); } }); if (performance.now() - S.laatsteMeld > 300) { S.laatsteMeld = performance.now(); this._meld(); } return; }
        if (S.regel.length < 200) S.regel += String.fromCharCode(b);
    },
    async startSerieel(baud, modus) {
        const S = this.serieel;
        if (!navigator.serial) { S.fout = 'Deze browser kent geen Web Serial. Gebruik Chrome of Edge.'; S.status = 'fout'; this._meld(); return false; }
        if (S.poort) await this.stopSerieel();
        try {
            const poort = await navigator.serial.requestPort();
            await poort.open({ baudRate: baud || S.baud });
            S.poort = poort; S.baud = baud || S.baud; S.modus = modus || 'midi'; S.regel = ''; S.status = 'aan'; S.fout = ''; S.berichten = 0;
            const info = poort.getInfo ? poort.getInfo() : {};
            S.naam = 'USB-serieel' + (info.usbVendorId ? ' (usb ' + info.usbVendorId.toString(16) + ':' + (info.usbProductId || 0).toString(16) + ')' : '');
            this._meld(); this._leesSerieel();
            return true;
        } catch (e) { S.fout = 'Seriële poort: ' + e.message; S.status = 'fout'; this._meld(); return false; }
    },
    async _leesSerieel() {
        const S = this.serieel, p = { status: 0, data: [], need: 0 }, poortNaam = { name: S.naam };
        while (S.poort && S.poort.readable) {
            S.lezer = S.poort.readable.getReader();
            try {
                for (;;) {
                    const { value, done } = await S.lezer.read(); if (done) break;
                    for (const b of value) { if (S.modus === 'tekst') this._seriëleTekst(b); else this._seriëleByte(b, p, poortNaam); }
                }
            } catch (e) { if (S.poort) { S.fout = 'Seriële poort: ' + e.message; S.status = 'fout'; } }
            finally { try { S.lezer.releaseLock(); } catch (e) {} }
        }
        S.lezer = null; if (S.status === 'aan') S.status = 'uit'; this._meld();
    },
    // een byte van de seriële midi-stroom, met running status; ook gebruikt door de tests
    _seriëleByte(b, p, poortNaam) {
        const S = this.serieel;
        if (b >= 0xf8) return;
        if (b & 0x80) { if (b >= 0xf0) { p.status = 0; return; } p.status = b; p.data = []; const t = b & 0xf0; p.need = (t === 0xc0 || t === 0xd0) ? 1 : 2; return; }
        if (!p.status) return;
        p.data.push(b);
        if (p.data.length >= p.need) {
            S.berichten++; this._binnen({ data: [p.status, ...p.data] }, poortNaam || { name: S.naam }); p.data = [];
            if (performance.now() - S.laatsteMeld > 500) { S.laatsteMeld = performance.now(); this._meld(); }
        }
    },
    async stopSerieel() {
        const S = this.serieel, poort = S.poort; S.poort = null;
        try { if (S.lezer) await S.lezer.cancel(); } catch (e) {}
        try { if (poort) await poort.close(); } catch (e) {}
        S.status = 'uit'; this.allesUit(); this._meld();
    },
    _meldFns: new Set(),
    opVerandering(fn) { this._meldFns.add(fn); return () => this._meldFns.delete(fn); },
    _meld() { this._meldFns.forEach(f => { try { f(); } catch (e) { console.warn(e); } }); },
    _binnen(e, poort) {
        const d = e.data, s = d[0];
        if (s >= 0xf8) return;      // klok en active sensing negeren we
        const type = s & 0xf0, k = s & 0x0f;
        if (s < 0xf0 && this.kanaal >= 0 && k !== this.kanaal) return;
        let b = { ruw: d, poort: poort.name, kanaal: k + 1, tijd: performance.now() };
        if (type === 0x90 && d[2] > 0) b = Object.assign(b, { soort: 'aan', noot: d[1], kracht: d[2] / 127 });
        else if (type === 0x80 || (type === 0x90 && d[2] === 0)) b = Object.assign(b, { soort: 'uit', noot: d[1] });
        else if (type === 0xb0) b = Object.assign(b, { soort: 'cc', cc: d[1], waarde: d[2] });
        else if (type === 0xc0) b = Object.assign(b, { soort: 'programma', programma: d[1] });
        else if (type === 0xe0) b = Object.assign(b, { soort: 'buiging', buiging: (((d[2] << 7) | d[1]) - 8192) / 8192 });
        else if (type === 0xd0) b = Object.assign(b, { soort: 'druk', waarde: d[1] });
        else b.soort = 'anders';
        this.verwerk(b);
    },
    // ook gebruikt door het schermklavier en de tests
    verwerk(b) {
        if (b.soort === 'aan') this.nootAan(b.noot, b.kracht);
        else if (b.soort === 'uit') this.nootUit(b.noot);
        else if (b.soort === 'cc' && b.cc === 64) { this.sustain = b.waarde >= 64; if (!this.sustain) { this.opgehouden.forEach(n => this._los(n)); this.opgehouden.clear(); } }
        else if (b.soort === 'cc' && (b.cc === 120 || b.cc === 123)) this.allesUit();
        else if (b.soort === 'buiging') { const d = this._doel(); if (d && d.buig) d.buig(b.buiging); }
        else if (b.soort === 'cc') { const d = this._doel(); if (d && d.cc) d.cc(b.cc, b.waarde); }
        this.luisteraars.forEach(f => { try { f(b); } catch (e) { console.warn(e); } });
    },
    // De bestemmingen. auto = het instrument dat nu open staat, anders de Stemkast.
    BESTEMMINGEN: [
        ['auto', 'Automatisch: wat open staat'],
        ['stemkast', 'Stemkast (synth met vocoder)'],
        ['orkest', 'Orkest (alle instrumenten)'],
        ['theremin', 'Theremin (Rockmore)'],
        ['tekenmachine', 'Tekenmachine (Oram)'],
        ['keytar', 'Keytar'],
        ['kringen', 'Kringen (Barron)'],
        ['drone', 'Drone (Radigue)'],
        ['echoruimte', 'Echoruimte (Oliveros)'],
        ['ciani', 'Ciani-kast'],
        ['gitaar', 'Gitaarsolo'],
        ['solo', 'Solo & Improvisatie (pads)'],
        ['padsynth', 'Synth van het pad'],
        ['padtoon', 'Gekozen pad, op toonhoogte'],
        ['pads', 'Pads (C2 is pad 1, C#2 pad 2, ...)'],
        ['niets', 'Niets, alleen tonen en opnemen']
    ],
    _doelen() {
        const D = {};
        const plug = (id) => SWT.open[id] && SWT.open[id].noteOn ? SWT.open[id] : null;
        ['stemkast', 'orkest', 'keytar', 'theremin', 'tekenmachine', 'kringen', 'drone', 'echoruimte'].forEach(id => { D[id] = plug(id); });
        D.ciani = (typeof ciani !== 'undefined' && ciani && ciani.speelMidi) ? { noteOn: (n, v) => ciani.speelMidi(n, v), noteOff: () => {} } : null;
        D.gitaar = (typeof gitaar !== 'undefined' && gitaar && gitaar.speelMidi) ? { noteOn: (n, v) => gitaar.speelMidi(n, v), noteOff: () => {}, buig: (b) => gitaar.buig && gitaar.buig(b), cc: (nr, w) => gitaar.cc && gitaar.cc(nr, w) } : null;
        D.solo = (typeof soloPlugin !== 'undefined' && soloPlugin && soloPlugin.speelNoot) ? { noteOn: (n) => soloPlugin.speelNoot(n), noteOff: () => {} } : null;
        D.padsynth = (document.getElementById('synthModal') && typeof noteOn === 'function') ? { noteOn: (n) => noteOn(n), noteOff: (n) => noteOff(n) } : null;
        D.padtoon = {
            noteOn: (n) => { let i = gekozen; if (i < 0 || !pads[i] || !pads[i].buffer) i = pads.findIndex(p => p && p.buffer); if (i >= 0) speel(i, undefined, { halveTonen: n - 60 }); },
            noteOff: () => {}
        };
        D.pads = { noteOn: (n) => { const i = n - 36; if (i >= 0 && i < AANTAL && pads[i] && pads[i].buffer) speel(i); }, noteOff: () => {} };
        D.niets = { noteOn: () => {}, noteOff: () => {} };
        return D;
    },
    _doel() {
        const D = this._doelen();
        if (this.bestemming !== 'auto') {
            if (D[this.bestemming]) return D[this.bestemming];
            if (this.bestemming === 'stemkast') { SWT._stilOpenen = true; SWT.openPlugin('stemkast'); return this._doelen().stemkast; }
            return null;
        }
        for (const id of ['orkest', 'keytar', 'stemkast', 'theremin', 'tekenmachine', 'kringen', 'drone', 'echoruimte', 'ciani', 'gitaar', 'solo', 'padsynth']) if (D[id]) return D[id];
        SWT._stilOpenen = true; SWT.openPlugin('stemkast');
        return this._doelen().stemkast;
    },
    nootAan(n, kracht) {
        if (kracht === undefined) kracht = 0.8;
        SWT.host.ctx();
        if (this.vast.has(n)) this._los(n);
        const d = this._doel();
        if (d) { try { d.noteOn(n, kracht); } catch (e) { console.warn('midi', e); } }
        this.vast.set(n, d);
        this.opgehouden.delete(n);
        const t = ctx.currentTime;
        this.laatste.push({ t, noot: n, kracht, duur: 0 }); if (this.laatste.length > 400) this.laatste.shift();
        if (this.opname) this.opname.open.set(n, { t, noot: n, kracht, duur: 0 });
    },
    nootUit(n) {
        if (this.sustain) { this.opgehouden.add(n); }
        else this._los(n);
        const t = ctx ? ctx.currentTime : 0;
        for (let i = this.laatste.length - 1; i >= 0; i--) if (this.laatste[i].noot === n && !this.laatste[i].duur) { this.laatste[i].duur = Math.max(0.02, t - this.laatste[i].t); break; }
        if (this.opname && this.opname.open.has(n)) { const o = this.opname.open.get(n); o.duur = Math.max(0.02, t - o.t); this.opname.noten.push(o); this.opname.open.delete(n); }
    },
    _los(n) { const d = this.vast.get(n); this.vast.delete(n); if (d) { try { d.noteOff(n); } catch (e) {} } },
    allesUit() {
        [...this.vast.keys()].forEach(n => this._los(n)); this.opgehouden.clear(); this.sustain = false;
        Object.values(SWT.open).forEach(p => { if (p && p.allesUit) p.allesUit(); });
    },
    startOpname() { SWT.host.ctx(); this.opname = { start: ctx.currentTime, noten: [], open: new Map() }; },
    stopOpname() {
        if (!this.opname) return null;
        const o = this.opname; this.opname = null; const t = ctx.currentTime;
        o.open.forEach(x => { x.duur = Math.max(0.02, t - x.t); o.noten.push(x); });
        o.noten.sort((a, b) => a.t - b.t); o.eind = t;
        return o;
    }
};

// ------------------------------------------------------------------ wat klinkt, en alles stil
// Elke open plugin kan klinkt() geven (een lijst met wat er van hem klinkt) en stil() (alles stoppen). Anne, 11-11-2026:
// "ik blijf geluid horen", "wat draait nog?": de werkbalk toont het en één knop stopt alles.
SWT.watKlinkt = function () {
    const r = [];
    Object.entries(SWT.open).forEach(([id, o]) => { if (o && typeof o.klinkt === 'function') { try { (o.klinkt() || []).forEach(t => r.push(t)); } catch (e) {} } });
    if (SWT._vormersAchter) r.push('Vormers (op de achtergrond)');
    const D = SWT.daw; if (D && D.speelt) r.unshift('Tijdlijn' + (D.neemtOp ? ' (opname)' : ''));
    if (D) { const solo = D.project.sporen.filter(x => x.solo); if (solo.length) r.push('Solo: ' + solo.map(x => x.naam).join(', ') + ' (de andere sporen zijn stil)'); }
    return r;
};
SWT.allesStil = function () {
    const D = SWT.daw; if (D) { try { if (D.neemtOp) D.stopOpname(); D.stop(); } catch (e) {} try { Object.values(D._motoren || {}).forEach(m => m.allesUit && m.allesUit()); } catch (e) {} }
    Object.values(SWT.open).forEach(o => { if (!o) return; try { if (typeof o.stil === 'function') o.stil(); else if (typeof o.allesUit === 'function') o.allesUit(); } catch (e) { console.warn('stil', e); } try { if (typeof o.stop === 'function' && o !== SWT.open.liveperformer) o.stop(); } catch (e) {} });
    try { if (typeof groepen !== 'undefined' && typeof zetBeat === 'function') groepen.forEach((g, n) => { if (g.beat) zetBeat(n, false); }); } catch (e) {}
    try { if (typeof losGroep !== 'undefined' && losGroep.beat && typeof zetBeat === 'function') zetBeat(-1, false); } catch (e) {}
    try { if (typeof pads !== 'undefined') pads.forEach(p => { ['bron', 'bronnen'].forEach(k => { const b = p[k]; if (!b) return; (Array.isArray(b) ? b : [b]).forEach(x => { try { x.stop(); } catch (e) {} }); }); }); } catch (e) {}
    try { if (typeof midiAllesUit === 'function') midiAllesUit(); } catch (e) {}
    try { if (SWT.midi && SWT.midi.allesUit) SWT.midi.allesUit(); } catch (e) {}
    try { if (typeof noteOff === 'function' && typeof ingedrukt !== 'undefined') [...ingedrukt].forEach(n => noteOff(n)); } catch (e) {}
    return true;
};

// ------------------------------------------------------------------ openen
SWT.openPlugin = function (id) {
    const p = SWT.plugins.find(x => x.id === id); if (!p) return null;
    if (SWT.open[id]) { const m = document.getElementById(id + 'Modal'); if (m) m.style.display = ''; return SWT.open[id]; }
    try { SWT.open[id] = p.open(SWT.host) || {}; }
    catch (e) { console.error('plugin ' + id, e); SWT.host.hint('De plugin ' + p.naam + ' kon niet openen: ' + e.message); return null; }
    try { SWT._spoorBalk(id, SWT.open[id], p); } catch (e) { console.warn('spoorbalk', e); }
    return SWT.open[id];
};

// ------------------------------------------------------------------ de spoorbalk: elk instrument eenvoudig naar een spoor
// Anne, 11-11-2026: "de plugins, effecten en instrumenten moeten echt perfect werken, en eenvoudig naar een spoor te kopiëren".
// Bovenin elk instrumentvenster: Klinkt via (rechtstreeks of door een spoor, met zijn inserts) en Opnemen naar spoor
// (wat het instrument speelt wordt een pad en een spoor op de tijdlijn). Een plugin geeft daarvoor zijn uitgang: uit (AudioNode)
// of verbind(node). Zonder uitgang blijft alleen Opnemen over, van alles wat klinkt.
SWT._spoorBalken = {};
SWT._spoorBalkWeg = function (id) { const b = SWT._spoorBalken[id]; if (!b) return; try { b.weg(); } catch (e) {} delete SWT._spoorBalken[id]; };
SWT._spoorBalk = function (id, o, p) {
    const eigen = ['orkest', 'liveperformer', 'padbank', 'spijker', 'midi', 'ingang', 'vormers', 'echoruimte', 'fxbak', 'woorden'];
    if (!o || eigen.includes(id) || !(SWT.GROEPEN.Instrumenten.ids.includes(id))) return;
    const modal = document.getElementById(id + 'Modal'); if (!modal) return; const plaat = modal.querySelector('.plaat'); const kop = plaat && plaat.querySelector('.plaatkop'); if (!kop || plaat.querySelector('.swspoorbalk')) return;
    const D = SWT.daw; if (!D) return; const c = SWT.host.ctx();
    const node = (typeof AudioNode !== 'undefined' && o.uit instanceof AudioNode) ? o.uit : null; const verbind = typeof o.verbind === 'function' ? o.verbind : null;
    const el = (tag, klas, html) => { const e = document.createElement(tag); if (klas) e.className = klas; if (html !== undefined) e.innerHTML = html; return e; };
    const balk = el('div', 'swspoorbalk'); kop.after(balk);
    const st = { via: null }; try { Object.assign(st, JSON.parse(localStorage.getItem('swt-via-' + id) || '{}')); } catch (e) {}
    const bewaar = () => { try { localStorage.setItem('swt-via-' + id, JSON.stringify(st)); } catch (e) {} };
    let om = null;
    const route = () => {
        const sp = st.via ? D.spoor(st.via) : null; const doel = sp ? D.bus(sp).inn : null;
        if (verbind) verbind(doel);
        else if (node) { try { node.disconnect(SWT.host.uitgang()); } catch (e) {} if (om) { try { node.disconnect(om); } catch (e) {} } node.connect(doel || SWT.host.uitgang()); om = doel; }
        info.textContent = sp ? 'Je speelt door het spoor ' + sp.naam + ': zijn inserts en effecten werken mee.' : '';
        if (sp && SWT.dawPaneel && SWT.dawPaneel.kiesSpoor) SWT.dawPaneel.kiesSpoor(sp.id);
    };
    let via = null;
    if (node || verbind) {
        balk.appendChild(el('b', '', 'Klinkt via'));
        via = document.createElement('select'); via.title = 'Rechtstreeks naar de uitgang, of door een spoor van de DAW (dan werken de inserts van dat spoor op wat je speelt)'; balk.appendChild(via);
        const vul = () => { via.innerHTML = ''; via.add(new Option('Rechtstreeks', '')); D.project.sporen.forEach(sp => via.add(new Option('Spoor: ' + sp.naam, sp.id))); via.add(new Option('+ Nieuw spoor voor ' + p.naam, 'nieuw')); via.value = (st.via && D.spoor(st.via)) ? st.via : ''; };
        vul(); via.onchange = () => { if (via.value === 'nieuw') { const sp = D.nieuwSpoor('audio', { naam: p.naam }); vul(); via.value = sp.id; } st.via = via.value || null; bewaar(); route(); };
        balk._vul = vul;
    }
    // opnemen naar spoor: een tap op de uitgang van het instrument (of alles wat klinkt), tot je weer klikt
    const opneem = el('button', 'mini opneem', '● Opnemen naar spoor'); opneem.title = (node ? 'Neemt op wat dit instrument speelt' : 'Neemt op wat er klinkt (alles)') + ', tot je nog eens klikt. Het wordt een pad en een nieuw spoor op de plek van de speelkop'; balk.appendChild(opneem);
    const info = el('span', 'swtklein'); balk.appendChild(info);
    let rec = null;
    opneem.onclick = async () => {
        if (c.state !== 'running') { try { await c.resume(); } catch (e) {} }
        if (rec) {
            const r = rec; rec = null; try { r.bron.disconnect(r.proc); r.proc.disconnect(); r.stil.disconnect(); } catch (e) {}
            opneem.classList.remove('aan'); opneem.textContent = '● Opnemen naar spoor';
            const n = r.L.reduce((a, x) => a + x.length, 0); if (n < c.sampleRate * 0.2) { info.textContent = 'Te kort, niets bewaard.'; return; }
            const buf = c.createBuffer(2, n, c.sampleRate); let q = 0; r.L.forEach((x, i) => { buf.copyToChannel(x, 0, q); buf.copyToChannel(r.R[i], 1, q); q += x.length; });
            let piek = 0; const d0 = buf.getChannelData(0); for (let i = 0; i < d0.length; i += 5) piek = Math.max(piek, Math.abs(d0[i]));
            if (piek < 0.004) { info.textContent = 'Er kwam niets binnen: speel iets terwijl je opneemt.'; return; }
            try { SWT.host.naarPad(buf, p.naam + ' opname'); info.textContent = 'Opname van ' + (n / c.sampleRate).toFixed(1) + ' s staat op een pad en een nieuw spoor.'; } catch (e) { info.textContent = 'Kon het niet op een pad zetten: ' + e.message; }
            return;
        }
        const proc = c.createScriptProcessor(4096, 2, 2); const stil = c.createGain(); stil.gain.value = 0; proc.connect(stil); stil.connect(c.destination);
        const L = [], R = []; proc.onaudioprocess = e => { if (!rec) return; L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); };
        const bron = node || SWT.host.uitgang(); bron.connect(proc); rec = { proc, stil, bron, L, R };
        opneem.classList.add('aan'); opneem.textContent = '■ Stop, naar spoor'; info.textContent = 'Opnemen. Speel; klik nog eens om te stoppen.';
    };
    const luister = D.luister((wat) => { if ((wat === 'sporen' || wat === 'project') && balk._vul) { balk._vul(); if (st.via && !D.spoor(st.via)) { st.via = null; bewaar(); } route(); } });
    if (st.via) route();
    SWT._spoorBalken[id] = { weg() { luister(); if (rec) { try { rec.bron.disconnect(rec.proc); rec.proc.disconnect(); } catch (e) {} rec = null; } if (node) { try { node.disconnect(); } catch (e) {} } } };
};
SWT.sluitPlugin = function (id) { const o = SWT.open[id]; delete SWT.open[id]; if (o && o.sluit) try { o.sluit(); } catch (e) { console.warn(e); } };

// Standaard sluiten voor een kast: knop, klik ernaast, Escape.
SWT.host.sluitBij = function (id, kast, opruimen) {
    const weg = () => { try { opruimen && opruimen(); } catch (e) { console.warn(e); } const o = SWT.open[id]; if (o) { try { if (typeof o.stil === 'function') o.stil(); else if (typeof o.allesUit === 'function') o.allesUit(); } catch (e) {} } if (SWT._spoorBalkWeg) SWT._spoorBalkWeg(id); kast.modal.remove(); delete SWT.open[id]; document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape' && document.getElementById(id + 'Modal') === kast.modal && kast.modal === [...document.querySelectorAll('.synthmodal')].pop()) weg(); };
    kast.sluitknop.onclick = weg;
    kast.modal.addEventListener('mousedown', (e) => { if (e.target === kast.modal) weg(); });
    document.addEventListener('keydown', esc);
    return weg;
};

// ------------------------------------------------------------------ het rek
// Knoppen in het vak Spelen, naast Gitaarsolo, Woorden en de Ciani-kast.
SWT._maakKnop = function (p) {
    const vak = document.getElementById('tvakSolo'); if (!vak || vak.querySelector('[data-plugin="' + p.id + '"]')) return;
    const b = document.createElement('button'); b.dataset.plugin = p.id; b.className = 'pluginknop';
    b.textContent = p.knop || p.naam; b.title = p.uitleg || '';
    b.onclick = () => SWT.openPlugin(p.id);
    vak.appendChild(b);
};
SWT._zetRek = function () {
    if (SWT._rekKlaar) return true;
    if (!document.getElementById('tvakSolo')) return false;
    SWT._rekKlaar = true;
    SWT.plugins.forEach(SWT._maakKnop);
    SWT._zetMenu();
    const id = (location.hash || '').slice(1);
    if (SWT.plugins.some(p => p.id === id)) setTimeout(() => SWT.openPlugin(id), 450);
    // midi stond de vorige keer aan: meteen weer aanzetten (de browser onthoudt de toestemming)
    try { if (localStorage.getItem('swt-midi-aan') === '1' && navigator.permissions) navigator.permissions.query({ name: 'midi' }).then(r => { if (r.state === 'granted') SWT.midi.start(); }).catch(() => {}); } catch (e) {}
    return true;
};
// ------------------------------------------------------------------ het menu
// Eén eenvoudig menu met alle plugins, in groepen (Anne, 11-11-2026: "zet alle plugins bij elkaar, ik wil eenvoudig menu").
SWT.GROEPEN = {
    Instrumenten: { ids: ['orkest', 'eerstesynth', 'stemkast', 'keytar', 'theremin', 'tekenmachine', 'kringen', 'drone', 'ciani', 'gitaar', 'spijker', 'baslijn', 'liveperformer', 'padbank'], uitleg: 'maken geluid' },
    Effecten: { ids: ['vormers', 'echoruimte', 'fxbak', 'woorden'], uitleg: 'vormen geluid' },
    Aansluiten: { ids: ['ingang', 'midi'], uitleg: 'geluidskaart, gitaar, microKORG, OpenTheremin', breed: true }
};
SWT._zetMenu = function () {
    const vak = document.getElementById('tvakSolo'); if (!vak || vak.querySelector('.swmenu')) return;
    const ingebouwd = { gitaar: ['Gitaarsolo', '#knopGitaar', 'Elektrische gitaar met de muis'], woorden: ['Woorden', '#knopWoorden', 'Woorden uit spraak of zang halen'], ciani: ['Ciani-kast', '#knopCiani', 'Vereenvoudigde 200-serie, naar Suzanne Ciani'], fxbak: ['Effectenbak', '#fxbak .fxknop, #fxbak button', 'De effecten van het gekozen geluid'] };
    const menus = [];
    const maakMenu = (naam, titel) => {
        const menu = document.createElement('details'); menu.className = 'swmenu'; menu.dataset.groep = naam;
        menu.innerHTML = '<summary title="' + titel + '">' + naam + ' &#9662;</summary><div class="swmenulijst"></div>';
        menu.addEventListener('toggle', () => { if (menu.open) menus.forEach(m => { if (m !== menu) m.open = false; }); });
        menus.push(menu); return menu;
    };
    const item = (menu, naam, titel, doe) => { const b = document.createElement('button'); b.className = 'swmenuitem'; b.textContent = naam; b.title = titel || ''; b.onclick = () => { menu.open = false; doe(); }; return b; };
    const gebruikt = new Set();
    // Beats: de ritmes van de Spijker-sequencer, meteen te kiezen (Anne: "waar vind ik Phil Collins beat terug en van Boogie?")
    const beats = maakMenu('Beats', 'Een ritme uit de Spijker-sequencer: Boogie, Billie Jean-stijl, Motown, Phil Collins-stijl, djembe, Latijns, Caribisch, Japans');
    const bl = beats.querySelector('.swmenulijst');
    const kies = (i) => { SWT.openPlugin('spijker'); const sp = SWT.open.spijker; if (sp && sp.zetRitme && sp.sjablonen) sp.zetRitme(sp.sjablonen[i]); };
    const sj = SWT.spijkerSjablonen ? SWT.spijkerSjablonen() : null;
    if (sj) { let groep = ''; sj.forEach((x, i) => { if (x.groep !== groep) { groep = x.groep; const h = document.createElement('div'); h.className = 'swmenugroep'; h.textContent = groep; bl.appendChild(h); } bl.appendChild(item(beats, x.naam, x.uitleg, () => kies(i))); }); }
    else bl.appendChild(item(beats, 'Spijker-sequencer', 'De drumcomputer met alle ritmes', () => SWT.openPlugin('spijker')));
    Object.entries(SWT.GROEPEN).forEach(([groep, def]) => {
        const menu = maakMenu(groep, groep + ': ' + (def.uitleg || '')); const lijst = menu.querySelector('.swmenulijst');
        def.ids.forEach(id => {
            const p = SWT.plugins.find(x => x.id === id);
            if (p) { lijst.appendChild(item(menu, p.knop || p.naam, p.uitleg, () => SWT.openPlugin(p.id))); gebruikt.add(id); return; }
            const ib = ingebouwd[id]; if (!ib) return; const el = document.querySelector(ib[1]); if (!el) return;
            lijst.appendChild(item(menu, ib[0], ib[2], () => el.click())); gebruikt.add(id);
        });
        if (!lijst.children.length) menu.remove();
    });
    const rest = SWT.plugins.filter(p => !gebruikt.has(p.id));
    if (rest.length) { const menu = maakMenu('Overig', 'De overige plugins'); const lijst = menu.querySelector('.swmenulijst'); rest.forEach(p => lijst.appendChild(item(menu, p.knop || p.naam, p.uitleg, () => SWT.openPlugin(p.id)))); }
    vak.classList.add('metmenu'); const na = vak.firstChild ? vak.firstChild.nextSibling : null;
    [beats, ...menus.filter(m => m !== beats)].forEach(m => { if (m.isConnected || m === beats || m.querySelector('.swmenuitem')) vak.insertBefore(m, na); });
    document.addEventListener('mousedown', e => { menus.forEach(m => { if (m.open && !m.contains(e.target)) m.open = false; }); });
};
SWT._maakKnopOud = SWT._maakKnop;
SWT._maakKnop = function (p) { SWT._maakKnopOud(p); const vak = document.getElementById('tvakSolo'); if (vak && vak.querySelector('.swmenu')) { vak.querySelectorAll('.swmenu').forEach(m => m.remove()); SWT._zetMenu(); } };
// Zolang er een pluginvenster open staat, krijgt body de klasse plugin-open: het venster staat dan bovenin en de
// tijdlijn (de sporen) blijft onderin in beeld (Anne, 11-11-2026: "je moet altijd de sporen laten staan").
(function () {
    let was = null;
    const kijk = () => { const open = [...document.querySelectorAll('.synthmodal')].some(m => m.id !== 'fxModal' && m.style.display !== 'none' && !m.hidden); if (open !== was) { was = open; document.body.classList.toggle('plugin-open', open); setTimeout(() => window.dispatchEvent(new Event('resize')), 60); } };
    const start = () => { new MutationObserver(kijk).observe(document.body, { childList: true }); kijk(); };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
(function wacht(n) { if (!SWT._zetRek() && n < 200) setTimeout(() => wacht(n + 1), 50); })(0);
window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (SWT.plugins.some(p => p.id === id)) SWT.openPlugin(id); });
