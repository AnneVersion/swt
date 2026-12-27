'use strict';
/* De Stemkast: een synth met vier stemmen en een vocoder, als plugin voor de studio.

   Eigen ontwerp van Sisters with Transistors. De opbouw is die van een klassieke
   virtueel-analoge synth: twee oscillatoren en ruis, een filter met een eigen
   envelope, een versterker met een envelope, twee LFO's, vier vrije koppelingen
   (patches), een modulatie-effect, een echo, een toonregeling en een arpeggiator.
   Met de vocoder zing of praat je door de synth heen.

   Omdat die opbouw zo gangbaar is, werkt wat je hier leert ook op een hardware-synth.
   Het Leerpad (leerpad.js) loopt er stap voor stap doorheen. */

(function () {
    const KLANKEN_OPSLAG = 'swt-stemkast-eigen';

    // ---- golfvormen die de Web Audio API niet zelf heeft ----
    function harmonisch(c, delen) {
        const re = new Float32Array(delen.length + 1), im = new Float32Array(delen.length + 1);
        delen.forEach((a, i) => { im[i + 1] = a; });
        return c.createPeriodicWave(re, im);
    }
    const GOLFDEFS = {
        stem: [1, 0.55, 0.9, 0.2, 0.65, 0.08, 0.3, 0.05, 0.12, 0.02, 0.06],          // een klinkerachtige golf
        orgel: [1, 0.8, 0, 0.6, 0, 0.4, 0, 0.5, 0, 0, 0, 0.3, 0, 0, 0, 0.2],         // trekregisters 16', 8', 4', 2'
        glas: [1, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0.35, 0, 0, 0, 0, 0, 0, 0.2],  // ijle boventonen
        hol: [1, 0, 0.33, 0, 0.2, 0, 0.14, 0, 0.11, 0, 0.09, 0, 0.07]                 // zacht blok
    };
    const OSC1_GOLVEN = [['sawtooth', 'zaag'], ['square', 'blok'], ['triangle', 'driehoek'], ['sine', 'sinus'], ['stem', 'stemgolf'], ['orgel', 'orgel'], ['glas', 'glas'], ['hol', 'hol'], ['ruis', 'ruis'], ['mic', 'microfoon']];
    const OSC2_GOLVEN = [['sawtooth', 'zaag'], ['square', 'blok'], ['triangle', 'driehoek']];
    const FILTERS = [['lp24', 'laag, steil'], ['lp12', 'laag, zacht'], ['bp12', 'band'], ['hp12', 'hoog']];
    const LFO_GOLVEN = [['sine', 'sinus'], ['triangle', 'driehoek'], ['square', 'blok'], ['sawtooth', 'zaag']];
    const BRONNEN = [['lfo1', 'LFO 1'], ['lfo2', 'LFO 2'], ['feg', 'filter-envelope'], ['aanslag', 'aanslag'], ['toets', 'toonhoogte'], ['wiel', 'modulatiewiel']];
    const DOELEN = [['toon', 'toonhoogte'], ['toon2', 'toon van osc 2'], ['cutoff', 'cutoff'], ['volume', 'volume'], ['pan', 'links-rechts']];
    const ARP_SOORTEN = [['op', 'omhoog'], ['neer', 'omlaag'], ['heen1', 'heen en weer'], ['heen2', 'heen en weer, eindtoon dubbel'], ['toeval', 'toeval'], ['samen', 'alles tegelijk']];
    const MAATDELEN = [['1', '1/4'], ['0.5', '1/8'], ['0.333', '1/8 triool'], ['0.25', '1/16'], ['0.125', '1/32']];
    const MODFX = [['chorus', 'chorus'], ['flanger', 'flanger'], ['ensemble', 'ensemble'], ['phaser', 'phaser']];
    const ECHO = [['stereo', 'stereo'], ['kruis', 'heen en weer'], ['links', 'alleen links']];

    function leeg() {
        return {
            naam: 'Leeg begin', stemmen: 'poly', glide: 0, octaaf: 0,
            osc1: { golf: 'sawtooth', fijn: 0 },
            osc2: { golf: 'square', mod: 'uit', halve: 0, fijn: 8 },
            mix: { o1: 0.8, o2: 0.4, ruis: 0 },
            filter: { soort: 'lp24', cutoff: 0.62, reso: 0.15, egInt: 0.3, key: 0.4 },
            feg: { a: 0.01, d: 0.4, s: 0.4, r: 0.3 },
            amp: { niveau: 0.75, pan: 0, vervorm: 0, aanslag: 0.5 },
            aeg: { a: 0.005, d: 0.3, s: 0.8, r: 0.3 },
            lfo1: { golf: 'triangle', snel: 3, sync: false },
            lfo2: { golf: 'sine', snel: 5.5, sync: false },
            patch: [{ bron: 'lfo2', doel: 'toon', int: 0 }, { bron: 'lfo1', doel: 'cutoff', int: 0 }, { bron: 'wiel', doel: 'toon', int: 0.15 }, { bron: 'aanslag', doel: 'cutoff', int: 0.2 }],
            modfx: { soort: 'chorus', snel: 0.4, diepte: 0 },
            echo: { soort: 'stereo', deel: '0.5', terug: 0.3, diepte: 0 },
            eq: { laag: 0, hoog: 0 },
            arp: { aan: false, soort: 'op', bereik: 1, gate: 0.6, deel: '0.25', vast: false, stappen: [1, 1, 1, 1, 1, 1, 1, 1] },
            voc: { aan: false, formant: 0, ruis: 0.15, droog: 0, gevoel: 0.5 }
        };
    }
    // Eigen klanken. Elke klank laat een ander deel van de synth horen; het Leerpad verwijst ernaar.
    function klank(naam, wijzig) { const p = leeg(); p.naam = naam; wijzig(p); return p; }
    const FABRIEK = [
        klank('Warme zaag', p => { p.osc2.golf = 'sawtooth'; p.osc2.fijn = 12; p.mix.o2 = 0.7; p.filter.cutoff = 0.55; p.filter.egInt = 0.35; p.aeg.r = 0.45; p.modfx.diepte = 0.35; }),
        klank('Glazen bel', p => { p.osc1.golf = 'glas'; p.osc2.golf = 'triangle'; p.osc2.mod = 'ring'; p.osc2.halve = 19; p.mix.o2 = 0.5; p.filter.soort = 'lp12'; p.filter.cutoff = 0.85; p.filter.egInt = 0; p.aeg.a = 0.002; p.aeg.d = 1.6; p.aeg.s = 0; p.aeg.r = 1.4; p.echo.diepte = 0.3; }),
        klank('Dikke bas', p => { p.stemmen = 'mono'; p.octaaf = -1; p.osc2.golf = 'square'; p.osc2.halve = -12; p.osc2.fijn = 4; p.mix.o2 = 0.8; p.filter.cutoff = 0.32; p.filter.reso = 0.3; p.filter.egInt = 0.55; p.feg.d = 0.25; p.feg.s = 0.1; p.aeg.s = 1; p.aeg.r = 0.1; p.amp.vervorm = 0.3; }),
        klank('Plukje', p => { p.osc1.golf = 'square'; p.mix.o2 = 0; p.filter.cutoff = 0.25; p.filter.reso = 0.55; p.filter.egInt = 0.7; p.feg.a = 0.001; p.feg.d = 0.18; p.feg.s = 0; p.aeg.a = 0.001; p.aeg.d = 0.35; p.aeg.s = 0; p.aeg.r = 0.25; p.echo.diepte = 0.25; }),
        klank('Ademende vlakte', p => { p.osc2.golf = 'sawtooth'; p.osc2.fijn = 18; p.mix.o2 = 0.7; p.filter.cutoff = 0.4; p.filter.egInt = 0.2; p.feg.a = 1.5; p.feg.d = 2; p.aeg.a = 1.2; p.aeg.r = 2.2; p.lfo1.snel = 0.25; p.patch[1].int = 0.35; p.modfx.soort = 'ensemble'; p.modfx.diepte = 0.7; p.echo.diepte = 0.2; }),
        klank('Zure lijn', p => { p.stemmen = 'mono'; p.glide = 0.06; p.osc1.golf = 'sawtooth'; p.mix.o2 = 0; p.filter.soort = 'lp24'; p.filter.cutoff = 0.22; p.filter.reso = 0.82; p.filter.egInt = 0.6; p.feg.d = 0.22; p.feg.s = 0.05; p.amp.vervorm = 0.45; p.echo.diepte = 0.2; }),
        klank('Orgel van zolder', p => { p.osc1.golf = 'orgel'; p.mix.o2 = 0; p.filter.cutoff = 0.8; p.filter.egInt = 0; p.aeg.a = 0.01; p.aeg.s = 1; p.aeg.r = 0.08; p.modfx.soort = 'phaser'; p.modfx.snel = 0.6; p.modfx.diepte = 0.55; p.patch[0].int = 0.04; }),
        klank('Robotstem', p => { p.voc.aan = true; p.osc1.golf = 'sawtooth'; p.osc2.golf = 'sawtooth'; p.osc2.halve = 7; p.mix.o2 = 0.5; p.voc.ruis = 0.2; p.aeg.s = 1; p.aeg.r = 0.15; }),
        klank('Fluisterkoor', p => { p.voc.aan = true; p.osc1.golf = 'stem'; p.osc2.golf = 'sawtooth'; p.osc2.fijn = 20; p.mix.o2 = 0.7; p.voc.ruis = 0.5; p.voc.formant = 0.25; p.modfx.soort = 'ensemble'; p.modfx.diepte = 0.6; p.echo.diepte = 0.3; }),
        klank('Golfslag', p => { p.osc1.golf = 'ruis'; p.mix.o2 = 0; p.filter.soort = 'bp12'; p.filter.cutoff = 0.45; p.filter.reso = 0.4; p.filter.egInt = 0; p.aeg.a = 1.5; p.aeg.r = 2.5; p.lfo1.golf = 'sine'; p.lfo1.snel = 0.12; p.patch[1].int = 0.6; p.patch[0].int = 0; p.echo.diepte = 0.15; }),
        klank('Klokkenspel arpeggio', p => { p.osc1.golf = 'triangle'; p.osc2.golf = 'triangle'; p.osc2.halve = 12; p.mix.o2 = 0.35; p.filter.cutoff = 0.75; p.aeg.a = 0.001; p.aeg.d = 0.5; p.aeg.s = 0; p.arp.aan = true; p.arp.soort = 'heen1'; p.arp.bereik = 2; p.arp.vast = true; p.echo.diepte = 0.35; p.echo.deel = '0.75'; }),
        klank('Ruimteschip', p => { p.osc1.golf = 'square'; p.osc2.golf = 'sawtooth'; p.osc2.halve = 7; p.mix.o2 = 0.5; p.lfo2.snel = 0.3; p.lfo2.golf = 'sawtooth'; p.patch[0].int = 0.5; p.filter.cutoff = 0.5; p.filter.reso = 0.45; p.echo.diepte = 0.5; p.echo.terug = 0.6; p.echo.soort = 'kruis'; }),
        klank('Stemgolf', p => { p.osc1.golf = 'stem'; p.osc2.golf = 'triangle'; p.osc2.halve = 12; p.mix.o2 = 0.25; p.filter.cutoff = 0.6; p.aeg.a = 0.08; p.aeg.r = 0.6; p.patch[0].int = 0.05; p.lfo2.snel = 5; p.modfx.diepte = 0.4; }),
        klank('Tweestemmig', p => { p.stemmen = 'unisono'; p.osc2.golf = 'sawtooth'; p.osc2.fijn = 25; p.mix.o2 = 0.7; p.filter.cutoff = 0.58; p.filter.egInt = 0.3; p.glide = 0.04; p.echo.diepte = 0.2; }),
        klank('Bijna een theremin', p => { p.stemmen = 'mono'; p.glide = 0.18; p.osc1.golf = 'sine'; p.mix.o2 = 0; p.filter.cutoff = 0.9; p.filter.egInt = 0; p.aeg.a = 0.12; p.aeg.r = 0.5; p.lfo2.snel = 5.8; p.patch[0].int = 0.06; p.echo.diepte = 0.2; }),
        leeg()
    ];

    // De vijf knoppen voor het spelen: de meest gebruikte instellingen, altijd onder handbereik.
    const SPEELKNOPPEN = [['filter.cutoff', 'Cutoff'], ['filter.reso', 'Resonantie'], ['aeg.a', 'Aanzet'], ['aeg.r', 'Loslaten'], ['tempo', 'Tempo']];

    // Alle instellingen met hun bereik. Het Leerpad gebruikt dezelfde paden.
    const DEF = {
        'stemmen': { label: 'Stemmen', keuze: [['poly', 'vier'], ['mono', 'één'], ['unisono', 'vier op één toon']] },
        'glide': { label: 'Glijden', min: 0, max: 0.5, stap: 0.01, e: ' s' },
        'octaaf': { label: 'Octaaf', min: -2, max: 2, stap: 1 },
        'osc1.golf': { label: 'Golf', keuze: OSC1_GOLVEN }, 'osc1.fijn': { label: 'Fijn', min: -50, max: 50, stap: 1, e: ' ct' },
        'osc2.golf': { label: 'Golf', keuze: OSC2_GOLVEN }, 'osc2.mod': { label: 'Koppeling', keuze: [['uit', 'los'], ['ring', 'ringmodulatie']] },
        'osc2.halve': { label: 'Halve tonen', min: -24, max: 24, stap: 1 }, 'osc2.fijn': { label: 'Fijn', min: -50, max: 50, stap: 1, e: ' ct' },
        'mix.o1': { label: 'Osc 1', min: 0, max: 1, stap: 0.01 }, 'mix.o2': { label: 'Osc 2', min: 0, max: 1, stap: 0.01 }, 'mix.ruis': { label: 'Ruis', min: 0, max: 1, stap: 0.01 },
        'filter.soort': { label: 'Soort', keuze: FILTERS }, 'filter.cutoff': { label: 'Cutoff', min: 0, max: 1, stap: 0.005 }, 'filter.reso': { label: 'Resonantie', min: 0, max: 1, stap: 0.01 },
        'filter.egInt': { label: 'Envelope', min: -1, max: 1, stap: 0.01 }, 'filter.key': { label: 'Toetsvolg', min: 0, max: 1, stap: 0.01 },
        'feg.a': { label: 'Aanzet', min: 0.001, max: 4, stap: 0.001, e: ' s' }, 'feg.d': { label: 'Verval', min: 0.01, max: 4, stap: 0.01, e: ' s' }, 'feg.s': { label: 'Houd', min: 0, max: 1, stap: 0.01 }, 'feg.r': { label: 'Loslaten', min: 0.01, max: 5, stap: 0.01, e: ' s' },
        'amp.niveau': { label: 'Niveau', min: 0, max: 1, stap: 0.01 }, 'amp.pan': { label: 'Links-rechts', min: -1, max: 1, stap: 0.01 }, 'amp.vervorm': { label: 'Vervorming', min: 0, max: 1, stap: 0.01 }, 'amp.aanslag': { label: 'Aanslaggevoel', min: 0, max: 1, stap: 0.01 },
        'aeg.a': { label: 'Aanzet', min: 0.001, max: 4, stap: 0.001, e: ' s' }, 'aeg.d': { label: 'Verval', min: 0.01, max: 4, stap: 0.01, e: ' s' }, 'aeg.s': { label: 'Houd', min: 0, max: 1, stap: 0.01 }, 'aeg.r': { label: 'Loslaten', min: 0.01, max: 5, stap: 0.01, e: ' s' },
        'lfo1.golf': { label: 'Golf', keuze: LFO_GOLVEN }, 'lfo1.snel': { label: 'Snelheid', min: 0.02, max: 20, stap: 0.01, e: ' Hz' },
        'lfo2.golf': { label: 'Golf', keuze: LFO_GOLVEN }, 'lfo2.snel': { label: 'Snelheid', min: 0.02, max: 20, stap: 0.01, e: ' Hz' },
        'modfx.soort': { label: 'Soort', keuze: MODFX }, 'modfx.snel': { label: 'Snelheid', min: 0.05, max: 8, stap: 0.01, e: ' Hz' }, 'modfx.diepte': { label: 'Diepte', min: 0, max: 1, stap: 0.01 },
        'echo.soort': { label: 'Soort', keuze: ECHO }, 'echo.deel': { label: 'Tijd', keuze: [['0.25', '1/16'], ['0.5', '1/8'], ['0.75', '1/8 punt'], ['1', '1/4'], ['2', '1/2']] }, 'echo.terug': { label: 'Terugkoppeling', min: 0, max: 0.9, stap: 0.01 }, 'echo.diepte': { label: 'Diepte', min: 0, max: 1, stap: 0.01 },
        'eq.laag': { label: 'Laag', min: -12, max: 12, stap: 0.5, e: ' dB' }, 'eq.hoog': { label: 'Hoog', min: -12, max: 12, stap: 0.5, e: ' dB' },
        'arp.soort': { label: 'Soort', keuze: ARP_SOORTEN }, 'arp.bereik': { label: 'Octaven', min: 1, max: 4, stap: 1 }, 'arp.gate': { label: 'Lengte', min: 0.05, max: 1, stap: 0.01 }, 'arp.deel': { label: 'Snelheid', keuze: MAATDELEN },
        'voc.formant': { label: 'Formant', min: -1, max: 1, stap: 0.01 }, 'voc.ruis': { label: 'Ruis erbij', min: 0, max: 1, stap: 0.01 }, 'voc.droog': { label: 'Eigen stem', min: 0, max: 1, stap: 0.01 }, 'voc.gevoel': { label: 'Gevoeligheid', min: 0, max: 1, stap: 0.01 }
    };
    for (let i = 0; i < 4; i++) { DEF['patch.' + i + '.bron'] = { label: 'Bron', keuze: BRONNEN }; DEF['patch.' + i + '.doel'] = { label: 'Doel', keuze: DOELEN }; DEF['patch.' + i + '.int'] = { label: 'Hoeveel', min: -1, max: 1, stap: 0.01 }; }

    const lees = (o, pad) => pad.split('.').reduce((x, k) => x == null ? x : x[k], o);
    const schrijf = (o, pad, v) => { const d = pad.split('.'); const l = d.pop(); const x = d.reduce((y, k) => y[k], o); x[l] = v; };
    const kopie = (p) => JSON.parse(JSON.stringify(p));

    SWT.registreer({
        id: 'stemkast', naam: 'Stemkast', knop: 'Stemkast',
        uitleg: 'Een synth met vier stemmen en een vocoder. Met een Leerpad dat je stap voor stap door je eigen synth leidt',
        open(host) { return bouw(host); }
    });

    // ==================================================================== de motor
    // Het geluid van de Stemkast, zonder scherm. haak (alles optioneel): licht(n, aan), flits(n),
    // hoor(n), allesUit(), opMic(), uitgang (een AudioNode). De DAW maakt er een per spoor.
    function maakMotor(host, haak) {
        haak = haak || {};
        const c = host.ctx();
        let P = kopie(FABRIEK[0]);
        const gespeeld = [];

        // ================================================================ geluid: de bus
        const bus = c.createGain();                 // alle stemmen komen hier samen
        const vocIn = c.createGain();               // de draaggolf voor de vocoder
        const naVoc = c.createGain();
        bus.connect(naVoc);                         // vocoder uit: rechtstreeks
        // vervorming
        const vervorm = c.createWaveShaper(); vervorm.oversample = '2x';
        const zetVervorm = () => { const k = P.amp.vervorm * 40; const n = 1024, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cu[i] = k ? Math.tanh(x * (1 + k)) / Math.tanh(1 + k) : x; } vervorm.curve = cu; };
        naVoc.connect(vervorm);
        // modulatie-effect: vertraging met een LFO (chorus, flanger, ensemble) of vier allpass-filters (phaser)
        const fxDroog = c.createGain(), fxNat = c.createGain(), fxUit = c.createGain();
        vervorm.connect(fxDroog); fxDroog.connect(fxUit);
        const fxLfo = c.createOscillator(); fxLfo.frequency.value = 0.4; fxLfo.start();
        const fxLfo2 = c.createOscillator(); fxLfo2.frequency.value = 0.4 * 1.37; fxLfo2.start();
        const vtr = [0, 1, 2].map(i => { const d = c.createDelay(0.05); d.delayTime.value = 0.012 + i * 0.004; const g = c.createGain(); g.gain.value = 0.003; (i === 1 ? fxLfo2 : fxLfo).connect(g); g.connect(d.delayTime); const p = c.createStereoPanner(); p.pan.value = [-0.7, 0.7, 0][i]; vervorm.connect(d); d.connect(p); return { d, g, p }; });
        const flTerug = c.createGain(); flTerug.gain.value = 0; vtr[0].d.connect(flTerug); flTerug.connect(vtr[0].d);
        const allp = [0, 1, 2, 3].map(() => { const f = c.createBiquadFilter(); f.type = 'allpass'; f.frequency.value = 800; f.Q.value = 0.7; return f; });
        allp.reduce((a, b) => { a.connect(b); return b; });
        const phLfo = c.createGain(); phLfo.gain.value = 600; fxLfo.connect(phLfo); allp.forEach(f => phLfo.connect(f.frequency));
        vervorm.connect(allp[0]);
        const vtrMix = c.createGain(), phMix = c.createGain();
        vtr.forEach(v => v.p.connect(vtrMix)); allp[3].connect(phMix);
        vtrMix.connect(fxNat); phMix.connect(fxNat); fxNat.connect(fxUit);
        // echo
        const echoIn = c.createGain();
        const dl = c.createDelay(3), dr = c.createDelay(3); const tl = c.createGain(), tr = c.createGain();
        const pl = c.createStereoPanner(); pl.pan.value = -0.8; const pr = c.createStereoPanner(); pr.pan.value = 0.8;
        const echoNat = c.createGain(); echoNat.gain.value = 0;
        const echoKleur = c.createBiquadFilter(); echoKleur.type = 'lowpass'; echoKleur.frequency.value = 4500;
        fxUit.connect(echoIn); echoIn.connect(echoKleur);
        dl.connect(pl); dr.connect(pr); pl.connect(echoNat); pr.connect(echoNat);
        const zetEchoLijnen = () => {
            [echoKleur, dl, dr, tl, tr].forEach(n => { try { n.disconnect(); } catch (e) {} });
            dl.connect(pl); dr.connect(pr);
            if (P.echo.soort === 'kruis') { echoKleur.connect(dl); dl.connect(tl); tl.connect(dr); dr.connect(tr); tr.connect(dl); }
            else if (P.echo.soort === 'links') { echoKleur.connect(dl); dl.connect(tl); tl.connect(dl); }
            else { echoKleur.connect(dl); echoKleur.connect(dr); dl.connect(tl); tl.connect(dl); dr.connect(tr); tr.connect(dr); }
        };
        // toonregeling en uitgang
        const eqL = c.createBiquadFilter(); eqL.type = 'lowshelf'; eqL.frequency.value = 220;
        const eqH = c.createBiquadFilter(); eqH.type = 'highshelf'; eqH.frequency.value = 4200;
        const uit = c.createGain(); uit.gain.value = 0.9;
        fxUit.connect(eqL); echoNat.connect(eqL); eqL.connect(eqH); eqH.connect(uit); uit.connect(haak.uitgang || host.uitgang());
        const kijkAn = c.createAnalyser(); kijkAn.fftSize = 1024; uit.connect(kijkAn);

        // de LFO's: vrijlopend, gedeeld door alle stemmen (zoals op de meeste synths)
        const lfo = { lfo1: c.createOscillator(), lfo2: c.createOscillator() };
        Object.values(lfo).forEach(o => o.start());
        const wiel = c.createConstantSource(); wiel.offset.value = 0; wiel.start();

        // ruis, één buffer voor alles
        const ruisBuf = (() => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
        const golven = {}; Object.keys(GOLFDEFS).forEach(k => { golven[k] = harmonisch(c, GOLFDEFS[k]); });

        // ================================================================ vocoder
        // 16 banden. De microfoon (modulator) bepaalt per band hoe hard de synth (draaggolf) daar klinkt.
        const VOC_BANDEN = 16;
        const vocUit = c.createGain(); vocUit.gain.value = 0;
        const vocRuis = c.createBufferSource(); vocRuis.buffer = ruisBuf; vocRuis.loop = true; vocRuis.start();
        const vocRuisG = c.createGain(); vocRuisG.gain.value = 0; vocRuis.connect(vocRuisG); vocRuisG.connect(vocIn);
        const micIn = c.createGain(); micIn.gain.value = 1;
        const droog = c.createGain(); droog.gain.value = 0; micIn.connect(droog); droog.connect(naVoc);
        const banden = [];
        const recht = c.createWaveShaper(); { const n = 1024, cu = new Float32Array(n); for (let i = 0; i < n; i++) cu[i] = Math.abs(i / (n - 1) * 2 - 1); recht.curve = cu; }
        for (let i = 0; i < VOC_BANDEN; i++) {
            const f = 120 * Math.pow(2, i * Math.log2(8000 / 120) / (VOC_BANDEN - 1));
            const mf = c.createBiquadFilter(); mf.type = 'bandpass'; mf.frequency.value = f; mf.Q.value = 6;
            const mr = c.createWaveShaper(); mr.curve = recht.curve;
            const ml = c.createBiquadFilter(); ml.type = 'lowpass'; ml.frequency.value = 25;
            const versterk = c.createGain(); versterk.gain.value = 18;
            micIn.connect(mf); mf.connect(mr); mr.connect(ml); ml.connect(versterk);
            const cf = c.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = f; cf.Q.value = 6;
            const vca = c.createGain(); vca.gain.value = 0;
            vocIn.connect(cf); cf.connect(vca); versterk.connect(vca.gain); vca.connect(vocUit);
            banden.push({ f, cf, versterk });
        }
        vocUit.connect(naVoc);
        let micStroom = null, micBron = null, micFout = '';
        async function zetMic(aan) {
            if (aan && !micStroom) {
                try {
                    micStroom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
                    micBron = c.createMediaStreamSource(micStroom); micBron.connect(micIn); micFout = '';
                } catch (e) { micFout = 'De microfoon mag niet of is er niet. Klik op het slotje links van het adres en sta de microfoon toe.'; }
            } else if (!aan && micStroom) { try { micBron.disconnect(); } catch (e) {} micStroom.getTracks().forEach(t => t.stop()); micStroom = null; micBron = null; }
            if (haak.opMic) haak.opMic();
        }
        const micNodig = () => P.voc.aan || P.osc1.golf === 'mic';

        // ================================================================ instellingen naar het geluid
        const cutoffHz = (v) => 30 * Math.pow(2, v * 9.2);      // 30 Hz tot ongeveer 18 kHz
        const resoQ = (v) => 0.5 + v * v * 24;
        const deelSec = (d) => host.slagDuur() * parseFloat(d);
        function zetBus() {
            const nu = c.currentTime;
            zetVervorm();
            Object.entries(lfo).forEach(([k, o]) => { const l = P[k]; o.type = l.golf; o.frequency.setTargetAtTime(l.snel, nu, 0.02); });
            // modulatie-effect
            const m = P.modfx, dp = m.diepte;
            fxLfo.frequency.setTargetAtTime(m.snel, nu, 0.05); fxLfo2.frequency.setTargetAtTime(m.snel * 1.37, nu, 0.05);
            const isPh = m.soort === 'phaser';
            fxDroog.gain.setTargetAtTime(1 - dp * 0.45, nu, 0.03);
            fxNat.gain.setTargetAtTime(dp * 0.9, nu, 0.03);
            phMix.gain.setTargetAtTime(isPh ? 1 : 0, nu, 0.03); vtrMix.gain.setTargetAtTime(isPh ? 0 : 1, nu, 0.03);
            vtr.forEach((v, i) => {
                const actief = m.soort === 'ensemble' ? 1 : (i === 0 ? 1 : (m.soort === 'chorus' && i === 1 ? 1 : 0));
                v.p.pan.value = m.soort === 'flanger' ? 0 : [-0.7, 0.7, 0][i];
                v.d.delayTime.setTargetAtTime(m.soort === 'flanger' ? 0.003 : 0.012 + i * 0.005, nu, 0.05);
                v.g.gain.setTargetAtTime(actief ? (m.soort === 'flanger' ? 0.0025 : 0.0035) : 0, nu, 0.05);
            });
            vtr.forEach((v, i) => { try { v.p.disconnect(); } catch (e) {} const actief = m.soort === 'ensemble' || i === 0 || (m.soort === 'chorus' && i === 1); if (actief) v.p.connect(vtrMix); });
            flTerug.gain.setTargetAtTime(m.soort === 'flanger' ? 0.7 : 0, nu, 0.05);
            // echo
            const t = Math.min(2.9, deelSec(P.echo.deel));
            dl.delayTime.setTargetAtTime(t, nu, 0.05); dr.delayTime.setTargetAtTime(P.echo.soort === 'stereo' ? t * 1.5 : t, nu, 0.05);
            tl.gain.setTargetAtTime(P.echo.terug, nu, 0.03); tr.gain.setTargetAtTime(P.echo.terug, nu, 0.03);
            echoNat.gain.setTargetAtTime(P.echo.diepte * 0.8, nu, 0.03);
            zetEchoLijnen();
            eqL.gain.setTargetAtTime(P.eq.laag, nu, 0.03); eqH.gain.setTargetAtTime(P.eq.hoog, nu, 0.03);
            // vocoder
            const v = P.voc;
            try { bus.disconnect(); } catch (e) {}
            if (v.aan) { bus.connect(vocIn); vocUit.gain.setTargetAtTime(1.6, nu, 0.03); }
            else { bus.connect(naVoc); vocUit.gain.setTargetAtTime(0, nu, 0.03); }
            const schuif = Math.pow(2, v.formant);
            banden.forEach(b => { b.cf.frequency.setTargetAtTime(Math.min(16000, b.f * schuif), nu, 0.03); b.versterk.gain.setTargetAtTime(6 + v.gevoel * 40, nu, 0.03); });
            vocRuisG.gain.setTargetAtTime(v.aan ? v.ruis * 0.5 : 0, nu, 0.03);
            droog.gain.setTargetAtTime(v.aan ? v.droog : 0, nu, 0.03);
            if (micNodig() && !micStroom) zetMic(true);
            // stemmen die klinken bijwerken
            stemmen.forEach(s => s.bij());
        }

        // ================================================================ een stem
        const stemmen = new Map();      // sleutel -> stem
        let laatsteToon = null;
        function maakStem(noot, kracht, vertraag, uniIdx) {
            const t = c.currentTime + (vertraag || 0.002);
            const f0 = (n) => 440 * Math.pow(2, (n + P.octaaf * 12 - 69) / 12);
            const nodes = [];
            const mk = (n) => { nodes.push(n); return n; };
            // oscillator 1
            let o1;
            const g = P.osc1.golf;
            if (g === 'ruis') { o1 = mk(c.createBufferSource()); o1.buffer = ruisBuf; o1.loop = true; o1.loopStart = Math.random(); }
            else if (g === 'mic') { o1 = null; }
            else { o1 = mk(c.createOscillator()); if (golven[g]) o1.setPeriodicWave(golven[g]); else o1.type = g; }
            const o2 = mk(c.createOscillator()); o2.type = P.osc2.golf;
            const ruis = mk(c.createBufferSource()); ruis.buffer = ruisBuf; ruis.loop = true; ruis.loopStart = Math.random();
            const g1 = c.createGain(), g2 = c.createGain(), gr = c.createGain();
            const ring = c.createGain(); ring.gain.value = 0;
            if (o1) o1.connect(g1); else if (micBron) micIn.connect(g1);
            if (P.osc2.mod === 'ring' && o1) { o2.connect(ring); o1.connect(ring.gain); ring.connect(g2); } else o2.connect(g2);
            ruis.connect(gr);
            // filter
            const f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter();
            const soort = P.filter.soort;
            f1.type = f2.type = soort === 'hp12' ? 'highpass' : soort === 'bp12' ? 'bandpass' : 'lowpass';
            const steil = soort === 'lp24';
            g1.connect(f1); g2.connect(f1); gr.connect(f1);
            let filterUit = f1; if (steil) { f1.connect(f2); filterUit = f2; }
            const amp = c.createGain(); amp.gain.value = 0;
            const pan = c.createStereoPanner();
            filterUit.connect(amp); amp.connect(pan); pan.connect(bus);
            // filter-envelope als spanning op de detune (cents) van de filters
            const feg = mk(c.createConstantSource()); feg.offset.value = 0;
            const fegNaarFilter = c.createGain(); feg.connect(fegNaarFilter); fegNaarFilter.connect(f1.detune); if (steil) fegNaarFilter.connect(f2.detune);
            // patches
            const patchNodes = [];
            const toonParams = [o2.detune].concat(o1 && o1.detune ? [o1.detune] : []).concat(g === 'ruis' && o1 ? [o1.playbackRate] : []);
            const stem = { noot, kracht, nodes, amp, f1, f2, o1, o2, feg, los: false, t0: t, sleutel: null };
            stem.bij = () => {
                const nu = c.currentTime;
                const n = stem.noot;
                const freq = f0(n);
                const uni = uniIdx === undefined ? 0 : (uniIdx - 1.5) * 9;
                if (o1 && o1.frequency) o1.frequency.setTargetAtTime(freq, nu, stem.glide || 0.003);
                if (o1 && o1.detune) o1.detune.setTargetAtTime(P.osc1.fijn + uni, nu, 0.01);
                if (o1 && g === 'ruis') o1.playbackRate.setTargetAtTime(Math.max(0.1, freq / 261.6), nu, 0.01);
                o2.frequency.setTargetAtTime(f0(n + P.osc2.halve), nu, stem.glide || 0.003);
                o2.detune.setTargetAtTime(P.osc2.fijn - uni, nu, 0.01);
                g1.gain.setTargetAtTime(P.mix.o1 * (g === 'mic' ? 2 : 1), nu, 0.01); g2.gain.setTargetAtTime(P.mix.o2, nu, 0.01); gr.gain.setTargetAtTime(P.mix.ruis, nu, 0.01);
                const key = Math.pow(freq / 261.6, P.filter.key);
                const fc = Math.min(19000, cutoffHz(P.filter.cutoff) * key * (1 + (stem.aanslagCut || 0)));
                f1.frequency.setTargetAtTime(fc, nu, 0.01); f2.frequency.setTargetAtTime(fc, nu, 0.01);
                f1.Q.setTargetAtTime(steil ? resoQ(P.filter.reso) * 0.7 : resoQ(P.filter.reso), nu, 0.01); f2.Q.setTargetAtTime(0.7, nu, 0.01);
                fegNaarFilter.gain.setTargetAtTime(P.filter.egInt * 6000, nu, 0.01);
                pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, P.amp.pan + (uniIdx === undefined ? 0 : (uniIdx - 1.5) * 0.4))), nu, 0.02);
                patchNodes.forEach(x => { try { x.disconnect(); } catch (e) {} }); patchNodes.length = 0;
                stem.aanslagCut = 0;
                P.patch.forEach(p => {
                    if (!p.int) return;
                    let bron = null, vast = 0;
                    if (p.bron === 'lfo1' || p.bron === 'lfo2') bron = lfo[p.bron];
                    else if (p.bron === 'feg') bron = feg;
                    else if (p.bron === 'wiel') bron = wiel;
                    else if (p.bron === 'aanslag') vast = stem.kracht;
                    else if (p.bron === 'toets') vast = (stem.noot - 60) / 24;
                    if (bron) {
                        const gg = c.createGain(); patchNodes.push(gg); bron.connect(gg);
                        if (p.doel === 'toon') { gg.gain.value = p.int * 1200; toonParams.forEach(pp => gg.connect(pp)); }
                        else if (p.doel === 'toon2') { gg.gain.value = p.int * 1200; gg.connect(o2.detune); }
                        else if (p.doel === 'cutoff') { gg.gain.value = p.int * 4800; gg.connect(f1.detune); if (steil) gg.connect(f2.detune); }
                        else if (p.doel === 'volume') { const tr = c.createGain(); patchNodes.push(tr); gg.gain.value = p.int * 0.5; gg.connect(tr.gain); amp.disconnect(); amp.connect(tr); tr.connect(pan); tr.gain.value = 1; }
                        else if (p.doel === 'pan') { gg.gain.value = p.int; gg.connect(pan.pan); }
                    } else if (vast) {
                        if (p.doel === 'cutoff') stem.aanslagCut += p.int * (vast - 0.5) * 2;
                        else if (p.doel === 'toon') { toonParams.forEach(pp => pp.setTargetAtTime((pp === o2.detune ? P.osc2.fijn : P.osc1.fijn) + p.int * vast * 1200, nu, 0.01)); }
                    }
                });
                if (stem.aanslagCut) { const fc2 = Math.min(19000, fc * Math.pow(2, stem.aanslagCut * 2)); f1.frequency.setTargetAtTime(fc2, nu, 0.01); f2.frequency.setTargetAtTime(fc2, nu, 0.01); }
            };
            stem.bij();
            // starten en de envelopes
            nodes.forEach(n => { if (n.start) n.start(t); });
            const top = P.amp.niveau * 0.32 * (1 - P.amp.aanslag + P.amp.aanslag * kracht) * (P.stemmen === 'unisono' ? 0.45 : 1);
            const A = P.aeg, F = P.feg;
            amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(top, t + Math.max(0.002, A.a)); amp.gain.setTargetAtTime(top * A.s, t + Math.max(0.002, A.a), Math.max(0.005, A.d / 3));
            feg.offset.setValueAtTime(0, t); feg.offset.linearRampToValueAtTime(1, t + Math.max(0.001, F.a)); feg.offset.setTargetAtTime(F.s, t + Math.max(0.001, F.a), Math.max(0.005, F.d / 3));
            stem.top = top;
            stem.loslaten = (wanneer) => {
                const tt = Math.max(c.currentTime, wanneer || c.currentTime);
                if (stem.los && !(tt < stem.losT - 0.02)) return;   // 27-12-2026: eerder loslaten dan gepland mag, anders klinkt een noot van de tijdlijn door na Stop
                stem.los = true; stem.losT = tt;
                if (tt < t - 0.005) { try { pan.disconnect(); } catch (e) {} }   // nog niet begonnen: dan ook niet meer laten horen
                [amp.gain, feg.offset].forEach((pp, i) => { if (pp.cancelAndHoldAtTime) pp.cancelAndHoldAtTime(tt); else { pp.cancelScheduledValues(tt); } pp.setTargetAtTime(0, tt, Math.max(0.005, (i ? F.r : A.r) / 4)); });
                const eind = tt + Math.max(A.r, 0.02) * 1.6 + 0.1;
                nodes.forEach(n => { try { n.stop(eind); } catch (e) {} });
                setTimeout(() => { try { pan.disconnect(); } catch (e) {} patchNodes.forEach(x => { try { x.disconnect(); } catch (e) {} }); }, (eind - c.currentTime) * 1000 + 200);
            };
            return stem;
        }

        // ================================================================ spelen
        const ingedrukt = [];           // volgorde van de toetsen, voor mono en arp
        let buiging = 0;
        function nootAanIntern(n, kracht, t) {
            gespeeld.push({ t: c.currentTime, noot: n });
            if (P.stemmen === 'poly') {
                if (stemmen.has(n)) stemmen.get(n).loslaten();
                // vier stemmen: de oudste valt weg
                const actief = [...stemmen.entries()].filter(([, s]) => !s.los);
                if (actief.length >= 4) { const [k, s] = actief.sort((a, b) => a[1].t0 - b[1].t0)[0]; s.loslaten(); stemmen.delete(k); }
                const s = maakStem(n, kracht, t); stemmen.set(n, s);
            } else if (P.stemmen === 'mono') {
                const oud = stemmen.get('mono');
                if (oud && !oud.los && P.glide > 0) { oud.glide = P.glide / 3; oud.noot = n; oud.bij(); oud.glide = 0; }
                else { if (oud) oud.loslaten(); stemmen.set('mono', maakStem(n, kracht, t)); }
            } else {
                for (let i = 0; i < 4; i++) { const k = 'u' + i; const oud = stemmen.get(k); if (oud && !oud.los && P.glide > 0) { oud.glide = P.glide / 3; oud.noot = n; oud.bij(); oud.glide = 0; } else { if (oud) oud.loslaten(); stemmen.set(k, maakStem(n, kracht, t, i)); } }
            }
            laatsteToon = n;
        }
        function nootUitIntern(n, t) {
            if (P.stemmen === 'poly') { const s = stemmen.get(n); if (s) { s.loslaten(t); stemmen.delete(n); } }
            else {
                const rest = ingedrukt.filter(x => x !== n);
                const sleutels = P.stemmen === 'mono' ? ['mono'] : ['u0', 'u1', 'u2', 'u3'];
                if (rest.length && laatsteToon === n) { nootAanIntern(rest[rest.length - 1], 0.7); }
                else if (!rest.length) sleutels.forEach(k => { const s = stemmen.get(k); if (s) { s.loslaten(t); stemmen.delete(k); } });
            }
        }
        function noteOn(n, kracht) {
            if (c.state === 'suspended') c.resume();
            if (kracht === undefined) kracht = 0.8;
            const i = ingedrukt.indexOf(n); if (i >= 0) ingedrukt.splice(i, 1); ingedrukt.push(n);
            if (haak.licht) haak.licht(n, true);
            if (haak.hoor) haak.hoor(n);
            if (P.arp.aan) { if (P.arp.vast && arpLos) { arpNoten.clear(); arpLos = false; } arpNoten.add(n); arpKracht = kracht; startArp(); return; }
            nootAanIntern(n, kracht);
        }
        function noteOff(n) {
            const i = ingedrukt.indexOf(n); if (i >= 0) ingedrukt.splice(i, 1);
            if (haak.licht) haak.licht(n, false);
            if (P.arp.aan) { if (P.arp.vast) { if (!ingedrukt.length) arpLos = true; } else { arpNoten.delete(n); if (!arpNoten.size) stopArp(); } return; }
            nootUitIntern(n);
        }
        function allesUit() { ingedrukt.length = 0; arpNoten.clear(); stopArp(); stemmen.forEach(s => s.loslaten()); stemmen.clear(); if (haak.allesUit) haak.allesUit(); }

        // ---- arpeggiator, op de klok van de studio ----
        const arpNoten = new Set(); let arpKracht = 0.8, arpLos = false, arpTimer = null, arpVolgende = 0, arpTel = 0;
        function arpReeks() {
            const basis = [...arpNoten].sort((a, b) => a - b); const r = [];
            for (let o = 0; o < P.arp.bereik; o++) basis.forEach(n => r.push(n + 12 * o));
            if (P.arp.soort === 'neer') r.reverse();
            if (P.arp.soort === 'heen1' && r.length > 2) r.push(...r.slice(1, -1).reverse());
            if (P.arp.soort === 'heen2' && r.length > 1) r.push(...r.slice().reverse());
            return r;
        }
        function arpLus() {
            if (!arpNoten.size) return;
            host.klok();
            const stap = host.slagDuur() * parseFloat(P.arp.deel);
            if (arpVolgende < c.currentTime - 0.05) arpVolgende = host.volgendeTel(c.currentTime + 0.02, stap);
            while (arpVolgende < c.currentTime + 0.12) {
                const r = arpReeks(); const stapNr = arpTel % 8;
                if (r.length && P.arp.stappen[stapNr]) {
                    const t = arpVolgende - c.currentTime; const lengte = stap * P.arp.gate;
                    const noten = P.arp.soort === 'samen' ? [...arpNoten] : [P.arp.soort === 'toeval' ? r[Math.floor(Math.random() * r.length)] : r[arpTel % r.length]];
                    noten.forEach(n => {
                        const s = maakStem(n, arpKracht, t); const k = 'arp' + n + '_' + arpTel; stemmen.set(k, s);
                        s.loslaten(arpVolgende + lengte); setTimeout(() => stemmen.delete(k), (t + lengte) * 1000 + 50);
                        gespeeld.push({ t: arpVolgende, noot: n });
                        if (haak.flits) setTimeout(() => haak.flits(n), Math.max(0, t * 1000));
                    });
                }
                arpTel++; arpVolgende += stap;
            }
        }
        function startArp() { if (arpTimer) return; arpVolgende = 0; arpTel = 0; arpTimer = setInterval(arpLus, 25); }
        function stopArp() { if (arpTimer) clearInterval(arpTimer); arpTimer = null; }

        const m = {
            c, bus, uit, kijkAn, lfo, wiel, stemmen, maakStem, noteOn, noteOff, allesUit, zetBus, zetMic, micNodig,
            arpNoten, stopArp, startArp, ingedrukt, gespeeld,
            get P() { return P; }, set P(nieuw) { P = nieuw; },
            micStatus: () => ({ stroom: !!micStroom, fout: micFout }),
            buig(x) { buiging = x; stemmen.forEach(s => { [s.o1, s.o2].forEach(o => { if (o && o.detune) o.detune.setTargetAtTime((o === s.o2 ? P.osc2.fijn : P.osc1.fijn) + x * 200, c.currentTime, 0.01); }); }); },
            klank(i) { const lijst = SWT.stemkastKlanken(); allesUit(); P = Object.assign(leeg(), kopie(lijst[((i % lijst.length) + lijst.length) % lijst.length])); zetBus(); },
            speelOp(n, kracht, t, duur) { const s = maakStem(n, kracht === undefined ? 0.8 : kracht, Math.max(0.002, t - c.currentTime)); const kk = 'daw' + n + '_' + t + '_' + Math.random(); stemmen.set(kk, s); s.loslaten(t + Math.max(0.03, duur)); setTimeout(() => stemmen.delete(kk), (t - c.currentTime + duur) * 1000 + 100); gespeeld.push({ t, noot: n }); },
            verbind(node) { try { uit.disconnect(); } catch (e) {} uit.connect(kijkAn); uit.connect(node || host.uitgang()); },
            niveau() { const b = new Float32Array(1024); kijkAn.getFloatTimeDomainData(b); let mx = 0; for (const x of b) mx = Math.max(mx, Math.abs(x)); return mx; },
            vernietig() { allesUit(); stopArp(); zetMic(false); setTimeout(() => { try { uit.disconnect(); } catch (e) {} [fxLfo, fxLfo2, lfo.lfo1, lfo.lfo2, wiel, vocRuis].forEach(o => { try { o.stop(); } catch (e) {} }); }, 600); }
        };
        zetBus();
        return m;
    }
    SWT.maakStemkastMotor = (host, haak) => maakMotor(host, haak);
    SWT.stemkastKlanken = () => { let eigen = []; try { eigen = JSON.parse(localStorage.getItem(KLANKEN_OPSLAG) || '[]'); } catch (e) {} return FABRIEK.concat(eigen); };

    function bouw(host) {
        const m = maakMotor(host, {
            licht: (n, aan) => licht(n, aan), flits: (n) => { const el = toetsEls[n]; if (el) { el.classList.add('arp'); setTimeout(() => el.classList.remove('arp'), 90); } },
            hoor: (n) => { if (stImp && stImp.aan()) stImp.hoor(n); }, allesUit: () => Object.values(toetsEls).forEach(e => e.classList.remove('in')), opMic: () => toon()
        });
        const { c, bus, uit, kijkAn, lfo, wiel, stemmen, maakStem, noteOn, noteOff, allesUit, zetBus, zetMic, micNodig, arpNoten, stopArp, ingedrukt, gespeeld } = m;
        let klankNr = 0;

        // ================================================================ het paneel
        const k = host.kast({ id: 'stemkast', model: 'Stemkast', naar: 'Vier stemmen en een vocoder. Twee oscillatoren, filter, twee envelopes, twee LFO’s, vier patches, effecten en een arpeggiator', breedte: 1240 });
        k.plaat.classList.add('stemplaat');
        // bovenbalk: scherm met klanknaam, klankkeuze, de vijf speelknoppen
        const boven = document.createElement('div'); boven.className = 'stemboven'; k.plaat.appendChild(boven);
        const scherm = document.createElement('div'); scherm.className = 'stemscherm';
        scherm.innerHTML = '<span class="nr"></span><span class="naam"></span><span class="wat"></span>';
        boven.appendChild(scherm);
        const klankVak = document.createElement('div'); klankVak.className = 'stemklanken'; boven.appendChild(klankVak);
        const klankSel = document.createElement('select'); klankSel.title = 'Kies een klank. De eerste zestien zijn van de Stemkast zelf, daarna je eigen bewaarde klanken'; klankVak.appendChild(klankSel);
        const kn = (t, titel, fn) => { const b = document.createElement('button'); b.className = 'mini'; b.textContent = t; b.title = titel; b.onclick = fn; klankVak.appendChild(b); return b; };
        kn('◀', 'Vorige klank', () => kiesKlank(klankNr - 1));
        kn('▶', 'Volgende klank', () => kiesKlank(klankNr + 1));
        kn('Bewaar', 'Bewaar deze klank onder een eigen naam. Blijft bewaard in deze browser', () => {
            const naam = prompt('Naam voor deze klank:', m.P.naam); if (!naam) return;
            const eigen = eigenKlanken(); const p = kopie(m.P); p.naam = naam; const i = eigen.findIndex(x => x.naam === naam); if (i >= 0) eigen[i] = p; else eigen.push(p);
            try { localStorage.setItem(KLANKEN_OPSLAG, JSON.stringify(eigen)); } catch (e) {}
            vulKlanken(); kiesKlank(FABRIEK.length + eigen.findIndex(x => x.naam === naam));
        });
        kn('Naar bestand', 'Download je eigen klanken als bestand, om te bewaren of te delen', () => host.download(new TextEncoder().encode(JSON.stringify({ stemkast: 1, klanken: eigenKlanken().length ? eigenKlanken() : [m.P] }, null, 1)), 'stemkast-klanken.json', 'application/json'));
        kn('Uit bestand', 'Lees klanken in uit een bestand dat iemand met je deelde', () => {
            const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
            i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); const nieuw = (j.klanken || []).filter(x => x && x.osc1 && x.filter); const eigen = eigenKlanken().concat(nieuw); localStorage.setItem(KLANKEN_OPSLAG, JSON.stringify(eigen)); vulKlanken(); zegScherm(nieuw.length + ' klanken ingelezen'); } catch (e) { zegScherm('Dat bestand kon ik niet lezen'); } };
            i.click();
        });
        const speel = document.createElement('div'); speel.className = 'stemspeel'; boven.appendChild(speel);
        const speelKnoppen = {};
        SPEELKNOPPEN.forEach(([pad, label]) => {
            const def = pad === 'tempo' ? { label, min: 40, max: 240, stap: 1, e: ' bpm' } : Object.assign({}, DEF[pad], { label });
            const w = pad === 'tempo' ? Math.round(host.bpm()) : lees(m.P, pad);
            const kk = host.knop(Object.assign({ standaard: w }, def), w, v => { if (pad === 'tempo') zetTempo(v); else zet(pad, v, true); });
            kk.classList.add('stemgroot'); kk.dataset.pad = pad; speel.appendChild(kk); speelKnoppen[pad] = kk;
        });
        function zetTempo(v) {
            const veld = document.getElementById('bpm');
            if (veld) { veld.value = Math.round(v); veld.dispatchEvent(new Event('input', { bubbles: true })); veld.dispatchEvent(new Event('change', { bubbles: true })); }
            else if (typeof bpm !== 'undefined') bpm = Math.round(v); // eslint-disable-line no-global-assign
            zegScherm('Tempo ' + Math.round(v));
        }
        const knopRij2 = document.createElement('div'); knopRij2.className = 'stemboven2'; k.plaat.appendChild(knopRij2);
        const arpKnop = document.createElement('button'); arpKnop.className = 'mini'; arpKnop.textContent = 'Arpeggiator'; arpKnop.title = 'Houd een akkoord vast: de arpeggiator speelt de noten een voor een, op het tempo van de studio';
        arpKnop.onclick = () => { zet('arp.aan', !m.P.arp.aan); };
        const vastKnop = document.createElement('button'); vastKnop.className = 'mini'; vastKnop.textContent = 'Vasthouden'; vastKnop.title = 'De arpeggiator blijft lopen als je de toetsen loslaat. Een nieuw akkoord vervangt het oude';
        vastKnop.onclick = () => { zet('arp.vast', !m.P.arp.vast); if (!m.P.arp.vast) { arpNoten.clear(); stopArp(); } };
        const vocKnop = document.createElement('button'); vocKnop.className = 'mini'; vocKnop.textContent = 'Vocoder'; vocKnop.title = 'Praat of zing in de microfoon en speel akkoorden: je stem krijgt de toonhoogte van de toetsen';
        vocKnop.onclick = () => zet('voc.aan', !m.P.voc.aan);
        const octMin = document.createElement('button'); octMin.className = 'mini'; octMin.textContent = 'Octaaf −'; octMin.onclick = () => zet('octaaf', Math.max(-2, m.P.octaaf - 1));
        const octPlus = document.createElement('button'); octPlus.className = 'mini'; octPlus.textContent = 'Octaaf +'; octPlus.onclick = () => zet('octaaf', Math.min(2, m.P.octaaf + 1));
        const leerKnop = document.createElement('button'); leerKnop.className = 'mini leerknop'; leerKnop.textContent = 'Leerpad: je eigen synth'; leerKnop.title = 'Stap voor stap door alle functies, op het scherm en op je eigen synth';
        leerKnop.onclick = () => { if (SWT.leerpad) SWT.leerpad.open(api); };
        const terug = document.createElement('button'); terug.className = 'mini'; terug.textContent = 'Terug naar de klank'; terug.title = 'Alle knoppen terug naar hoe deze klank was'; terug.onclick = () => kiesKlank(klankNr);
        // improviseren: de Stemkast speelt zelf zinnen in een toonladder (plugins/improvisator.js)
        const impLadders = { 'mineur pentatoniek': [0, 3, 5, 7, 10], 'majeur pentatoniek': [0, 2, 4, 7, 9], 'blues': [0, 3, 5, 6, 7, 10], 'majeur': [0, 2, 4, 5, 7, 9, 11], 'mineur': [0, 2, 3, 5, 7, 8, 10], 'dorisch': [0, 2, 3, 5, 7, 9, 10] };
        const impSt = { ladder: 'mineur pentatoniek', grond: 9 };
        const stImp = SWT.maakImprovisator ? SWT.maakImprovisator({
            speel: (n, t, o) => { const s = maakStem(n, o.kracht, Math.max(0.002, t - c.currentTime)); const kk = 'imp' + n + '_' + t; stemmen.set(kk, s); s.loslaten(t + o.duur); setTimeout(() => stemmen.delete(kk), (t - c.currentTime + o.duur) * 1000 + 80); gespeeld.push({ t, noot: n }); const w = Math.max(0, (t - c.currentTime) * 1000); setTimeout(() => { const el = toetsEls[n]; if (el) { el.classList.add('arp'); setTimeout(() => el.classList.remove('arp'), Math.min(400, o.duur * 1000)); } }, w); },
            ladder: () => impLadders[impSt.ladder], grond: () => impSt.grond, bereik: () => [57 - 12 * 0, 81]
        }) : null;
        const impKnop = document.createElement('button'); impKnop.className = 'mini'; impKnop.textContent = 'Improviseren';
        impKnop.title = 'De Stemkast speelt zelf melodieën in de gekozen toonladder: een vraag, dan een antwoord. Speel zelf een zinnetje en wacht even, dan antwoordt hij';
        const impLad = document.createElement('select'); impLad.title = 'Toonladder voor het improviseren'; Object.keys(impLadders).forEach(k => impLad.add(new Option(k, k)));
        const impGrond = document.createElement('select'); impGrond.title = 'Grondtoon'; ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].forEach((n, i) => impGrond.add(new Option(n, i))); impGrond.value = 9;
        const impStijl = document.createElement('select'); impStijl.title = 'Stijl van improviseren'; (SWT.improStijlen || [['zingend', 'zingend']]).forEach(([v, t]) => impStijl.add(new Option(t, v)));
        impLad.onchange = () => { impSt.ladder = impLad.value; }; impGrond.onchange = () => { impSt.grond = +impGrond.value; }; impStijl.onchange = () => stImp && stImp.zet({ stijl: impStijl.value });
        impKnop.onclick = () => { if (!stImp) return; if (stImp.aan()) { stImp.stop(); impKnop.classList.remove('aan'); impKnop.textContent = 'Improviseren'; } else { host.klok(); stImp.start(); impKnop.classList.add('aan'); impKnop.textContent = 'Improviseren aan'; } };
        if (stImp) stImp.zet({ deel: 0.5, dichtheid: 0.55, sprong: 3, lengte: 0.95, stijl: 'zingend', meespelen: true });
        [arpKnop, vastKnop, vocKnop, octMin, octPlus, terug, impKnop, impLad, impGrond, impStijl, leerKnop].forEach(x => knopRij2.appendChild(x));
        const micMelding = document.createElement('span'); micMelding.className = 'swtklein'; knopRij2.appendChild(micMelding);

        // de modules
        const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster stemrooster'; k.plaat.appendChild(rooster);
        const velden = {};      // pad -> { zet(v) , el }
        function maakVeld(ouder, pad) {
            const d = DEF[pad]; const w = lees(m.P, pad);
            if (d.keuze) {
                const wrap = document.createElement('label'); wrap.className = 'stemkeuze'; wrap.dataset.pad = pad; const sp = document.createElement('span'); sp.textContent = d.label; wrap.appendChild(sp);
                const se = host.keuze(wrap, d.keuze, w, v => zet(pad, v, true), d.label); ouder.appendChild(wrap);
                velden[pad] = { el: wrap, zet: v => { se.value = String(v); } };
            } else {
                const kk = host.knopje(ouder, d.label, d.min, d.max, d.stap, w, v => zet(pad, v, true), d.e || '');
                kk.dataset.pad = pad;
                velden[pad] = { el: kk, zet: v => { if (kk.zet) kk.zet(v); } };
            }
        }
        const MODULES = [
            ['stem', '1', 'Stemmen', 'Vier stemmen tegelijk, één stem (voor bas en solo), of alle vier op één toon voor een dikke klank. Glijden laat de toon van noot naar noot schuiven.', [['', ['stemmen', 'glide', 'octaaf']]]],
            ['osc1', '2', 'Oscillator 1', 'De bron van de klank. Zaag klinkt helder, blok hol, driehoek en sinus zacht. Stemgolf, orgel, glas en hol zijn eigen golven. Ruis is voor wind en slagwerk, microfoon laat je eigen stem door het filter gaan.', [['', ['osc1.golf', 'osc1.fijn']]]],
            ['osc2', '3', 'Oscillator 2', 'Een tweede bron. Iets ontstemd ten opzichte van 1 wordt de klank breder; op een kwint (7 halve tonen) of octaaf (12) dikker. Ringmodulatie vermenigvuldigt de twee: metalen en belachtige klanken.', [['', ['osc2.golf', 'osc2.mod']], ['', ['osc2.halve', 'osc2.fijn']]]],
            ['mix', '4', 'Mengpaneel', 'Hoe hard elke bron het filter in gaat.', [['', ['mix.o1', 'mix.o2', 'mix.ruis']]]],
            ['filter', '5', 'Filter', 'Het filter haalt boventonen weg. Laag laat alleen het lage door: dicht is dof, open is helder. Resonantie zet een piek op de grens, dat geeft het piepende, natte geluid. Envelope zegt hoeveel de filter-envelope de cutoff beweegt.', [['', ['filter.soort', 'filter.cutoff', 'filter.reso']], ['', ['filter.egInt', 'filter.key']]]],
            ['feg', '6', 'Filter-envelope', 'Hoe de cutoff beweegt als je een toets aanslaat: aanzet (omhoog), verval (terug naar houd), houd (zolang je de toets vasthoudt), loslaten (na de toets).', [['', ['feg.a', 'feg.d', 'feg.s', 'feg.r']]]],
            ['amp', '7', 'Versterker', 'Volume, plaats links-rechts, vervorming en hoeveel harder je speelt als je harder aanslaat.', [['', ['amp.niveau', 'amp.pan', 'amp.vervorm', 'amp.aanslag']]]],
            ['aeg', '8', 'Volume-envelope', 'Hoe het volume verloopt per toets. Korte aanzet en verval zonder houd is een plukje; lange aanzet is een aanzwellende strijker.', [['', ['aeg.a', 'aeg.d', 'aeg.s', 'aeg.r']]]],
            ['lfo', '9', 'LFO 1 en 2', 'Langzame golven die iets laten bewegen. Wat ze bewegen kies je bij de patches. LFO 2 staat standaard klaar voor vibrato.', [['LFO 1', ['lfo1.golf', 'lfo1.snel']], ['LFO 2', ['lfo2.golf', 'lfo2.snel']]]],
            ['patch', '10', 'Patches', 'Vier vrije koppelingen: een bron (LFO, envelope, aanslag, toonhoogte, modulatiewiel) laat een doel bewegen. Hoeveel mag ook negatief, dan beweegt het andersom.', [0, 1, 2, 3].map(i => ['Patch ' + (i + 1), ['patch.' + i + '.bron', 'patch.' + i + '.doel', 'patch.' + i + '.int']])],
            ['modfx', '11', 'Modulatie-effect', 'Chorus en ensemble maken de klank breed en zwevend, flanger geeft een straaljager, phaser een draaiende klank.', [['', ['modfx.soort', 'modfx.snel', 'modfx.diepte']]]],
            ['echo', '12', 'Echo en toon', 'Een echo op het tempo van de studio, en een toonregeling voor laag en hoog.', [['', ['echo.soort', 'echo.deel', 'echo.terug', 'echo.diepte']], ['Toon', ['eq.laag', 'eq.hoog']]]],
            ['arp', '13', 'Arpeggiator', 'Houd een akkoord vast en de noten komen een voor een. Met de acht stapjes zet je tellen uit voor een ritme.', [['', ['arp.soort', 'arp.bereik', 'arp.gate', 'arp.deel']]]],
            ['voc', '14', 'Vocoder', 'Je stem bepaalt de klankkleur, de toetsen de toonhoogte. Formant schuift de klinkers omhoog (kinderstem) of omlaag (reus). Ruis erbij maakt de s en t beter verstaanbaar.', [['', ['voc.formant', 'voc.ruis', 'voc.droog', 'voc.gevoel']]]]
        ];
        const modEls = {};
        MODULES.forEach(([id, nr, naam, uitleg, rijen]) => {
            const inh = host.module(rooster, { id, nr, naam, uitleg });
            modEls[id] = inh.parentElement;
            const u = document.createElement('p'); u.className = 'stemuitleg'; u.textContent = uitleg; inh.appendChild(u);
            rijen.forEach(([lab, paden]) => { const r = host.rij(inh, lab); paden.forEach(p => maakVeld(r, p)); });
            if (id === 'arp') {
                const r = host.rij(inh, 'Stappen'); const st = document.createElement('div'); st.className = 'arpstappen';
                for (let i = 0; i < 8; i++) { const b = document.createElement('button'); b.className = 'mini'; b.textContent = i + 1; b.onclick = () => { m.P.arp.stappen[i] = m.P.arp.stappen[i] ? 0 : 1; toon(); }; st.appendChild(b); }
                r.appendChild(st); velden['arp.stappen'] = { el: st, zet: () => {} };
            }
        });

        // het klavier
        const klBlok = document.createElement('div'); klBlok.className = 'stemklavierblok'; k.plaat.appendChild(klBlok);
        const klavier = document.createElement('div'); klavier.className = 'swtklavier stemklavier'; klBlok.appendChild(klavier);
        const toetsEls = {};
        for (let n = 36; n <= 84; n++) { const t = document.createElement('div'); t.className = 'swttoets' + ([1, 3, 6, 8, 10].includes(n % 12) ? ' zwart' : ''); t.dataset.noot = n; if (n % 12 === 0) { const s = document.createElement('span'); s.textContent = host.nootNaam(n); t.appendChild(s); } klavier.appendChild(t); toetsEls[n] = t; }
        function licht(n, aan) { const el = toetsEls[n - 0]; if (el) el.classList.toggle('in', aan); }
        let muis = null;
        klavier.addEventListener('pointerdown', e => { const t = e.target.closest('.swttoets'); if (!t) return; e.preventDefault(); klavier.setPointerCapture(e.pointerId); muis = +t.dataset.noot; const r = t.getBoundingClientRect(); noteOn(muis, 0.4 + 0.6 * Math.min(1, (e.clientY - r.top) / r.height)); });
        klavier.addEventListener('pointermove', e => { if (muis === null) return; const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest && el.closest('.swttoets'); if (t && +t.dataset.noot !== muis) { noteOff(muis); muis = +t.dataset.noot; noteOn(muis, 0.8); } });
        const muisLos = () => { if (muis !== null) { noteOff(muis); muis = null; } };
        klavier.addEventListener('pointerup', muisLos); klavier.addEventListener('pointercancel', muisLos);

        // wat je speelt: scoop en opnemen naar een pad
        const kijk = document.createElement('div'); kijk.className = 'stemkijk'; klBlok.appendChild(kijk);
        const scoop = document.createElement('canvas'); scoop.width = 360; scoop.height = 74; scoop.className = 'gitaarscoop'; kijk.appendChild(scoop);
        const opKnop = document.createElement('button'); opKnop.className = 'mini'; opKnop.textContent = '● Opnemen naar pad'; opKnop.title = 'Neemt op wat de Stemkast speelt en zet het op het eerste lege pad, met de noten in de pianorol'; kijk.appendChild(opKnop);
        let opname = null;
        opKnop.onclick = () => {
            if (opname) {
                const o = opname; opname = null; try { o.tap.disconnect(); o.proc.disconnect(); } catch (e) {}
                opKnop.textContent = '● Opnemen naar pad'; opKnop.classList.remove('aan');
                const n = o.stukken.reduce((a, x) => a + x[0].length, 0); if (n < 2000) return;
                const buf = c.createBuffer(2, n, c.sampleRate); let p = 0;
                o.stukken.forEach(([l, r]) => { buf.copyToChannel(l, 0, p); buf.copyToChannel(r, 1, p); p += l.length; });
                const noten = gespeeld.filter(x => x.t >= o.start).map(x => ({ t: x.t, noot: x.noot, duur: 0.25 }));
                const j = host.naarPad(buf, 'Stemkast ' + m.P.naam, noten, o.start, noten.length ? noten[0].noot : 60);
                zegScherm('Opname op pad ' + (j + 1));
                return;
            }
            const tap = c.createGain(); uit.connect(tap);
            const proc = c.createScriptProcessor(4096, 2, 2); const stukken = [];
            proc.onaudioprocess = (e) => { if (opname && opname.proc === proc) stukken.push([new Float32Array(e.inputBuffer.getChannelData(0)), new Float32Array(e.inputBuffer.getChannelData(1))]); };
            tap.connect(proc); const stilte = c.createGain(); stilte.gain.value = 0; proc.connect(stilte); stilte.connect(c.destination);
            opname = { tap, proc, stukken, start: c.currentTime };
            opKnop.textContent = '■ Stop, naar pad'; opKnop.classList.add('aan');
        };
        const sg = scoop.getContext('2d'); const buf = new Float32Array(1024); let loop = null;
        const tekenScoop = () => {
            kijkAn.getFloatTimeDomainData(buf); const W = scoop.width, H = scoop.height;
            sg.fillStyle = '#0b1a14'; sg.fillRect(0, 0, W, H);
            sg.strokeStyle = 'rgba(120,200,160,.16)'; for (let x = 0; x <= W; x += W / 8) { sg.beginPath(); sg.moveTo(x + 0.5, 0); sg.lineTo(x + 0.5, H); sg.stroke(); }
            let start = 0; for (let i = 1; i < 512; i++) if (buf[i - 1] < 0 && buf[i] >= 0) { start = i; break; }
            sg.save(); sg.shadowColor = '#4dff9a'; sg.shadowBlur = 6; sg.strokeStyle = '#7dffb0'; sg.lineWidth = 1.4; sg.beginPath();
            for (let x = 0; x < W; x++) { const v = buf[start + Math.floor(x / W * 512)] || 0; const y = H / 2 - v * H * 0.9; if (x) sg.lineTo(x, y); else sg.moveTo(x, y); }
            sg.stroke(); sg.restore();
            sg.fillStyle = 'rgba(244,239,228,.6)'; sg.font = '9px "Segoe UI", Helvetica, Arial'; sg.fillText('WAT JE HOORT' + (opname ? ' · OPNAME LOOPT' : ''), 6, 11);
            loop = requestAnimationFrame(tekenScoop);
        };
        loop = requestAnimationFrame(tekenScoop);

        // computertoetsen: dezelfde letters als de synth van de studio (onderste rij vanaf C3, bovenste vanaf C4)
        const toetsNoot = (key) => { if (typeof nootVoorToets === 'function') return nootVoorToets(key); return -1; };
        const toetsIn = new Set();
        const kd = (e) => {
            if (!SWT.open.stemkast || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement || {}).tagName)) return;
            if (document.querySelector('.synthmodal:last-of-type') !== k.modal && document.querySelector('#leerpadModal') === null) return;
            const n = toetsNoot(e.key.toLowerCase()); if (n < 0) return;
            e.preventDefault(); e.stopPropagation(); toetsIn.add(e.key.toLowerCase()); noteOn(n + 0, 0.8);
        };
        const ku = (e) => { const key = e.key.toLowerCase(); if (!toetsIn.has(key)) return; toetsIn.delete(key); const n = toetsNoot(key); if (n >= 0) noteOff(n); };
        document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);

        const voet = document.createElement('div'); voet.className = 'plaatvoet';
        voet.innerHTML = '<span class="uitleg">Spelen kan met de muis (lager op de toets is harder), met de letters van je toetsenbord (Z tot M is C3, Q tot U is C4) of met een midi-keyboard via de plugin Midi. Klik op de kop van een blok om het in te klappen. Klanken die je bewaart blijven in deze browser; met Naar bestand kun je ze delen.</span>';
        k.plaat.appendChild(voet);

        // ================================================================ instellen
        let schermTimer = null;
        function zegScherm(t) { scherm.querySelector('.wat').textContent = t; clearTimeout(schermTimer); schermTimer = setTimeout(() => { scherm.querySelector('.wat').textContent = ''; }, 2200); }
        function waardeTekst(pad, v) { const d = DEF[pad]; if (!d) return String(v); if (d.keuze) { const x = d.keuze.find(q => String(q[0]) === String(v)); return x ? x[1] : v; } const r = Math.abs(v) < 10 ? Math.round(v * 100) / 100 : Math.round(v); return String(r).replace('.', ',') + (d.e || ''); }
        function zet(pad, v, doorHand) {
            if (pad === 'tempo') { zetTempo(v); return; }
            const d = DEF[pad];
            if (d && !d.keuze && typeof v === 'string') v = parseFloat(v);
            if (d && d.keuze && typeof lees(m.P, pad) === 'number') v = parseFloat(v);
            const oud = lees(m.P, pad); schrijf(m.P, pad, v);
            if (pad === 'arp.aan' && !v) { arpNoten.clear(); stopArp(); }
            if (pad === 'voc.aan' || pad === 'osc1.golf') { if (!micNodig() && m.micStatus().stroom) zetMic(false); }
            if (pad === 'stemmen' && oud !== v) allesUit();
            zetBus(); toon(doorHand ? pad : null);
            if (d) zegScherm(d.label + '  ' + waardeTekst(pad, v));
            luisteraars.forEach(f => { try { f(pad, v, doorHand); } catch (e) {} });
        }
        function toon(alleen) {
            Object.entries(velden).forEach(([pad, f]) => { if (alleen && alleen === pad) return; f.zet(lees(m.P, pad)); });
            Object.entries(speelKnoppen).forEach(([pad, kk]) => { if (alleen === pad) return; if (kk.zet) kk.zet(pad === 'tempo' ? host.bpm() : lees(m.P, pad)); });
            arpKnop.classList.toggle('aan', !!m.P.arp.aan); vastKnop.classList.toggle('aan', !!m.P.arp.vast); vocKnop.classList.toggle('aan', !!m.P.voc.aan);
            [...rooster.querySelectorAll('.arpstappen button')].forEach((b, i) => b.classList.toggle('aan', !!m.P.arp.stappen[i]));
            scherm.querySelector('.nr').textContent = String(klankNr + 1).padStart(2, '0');
            scherm.querySelector('.naam').textContent = m.P.naam;
            micMelding.textContent = m.micStatus().fout || (micNodig() ? (m.micStatus().stroom ? 'Microfoon staat aan.' : 'Microfoon wordt aangezet...') : '') + (m.P.octaaf ? '  Octaaf ' + (m.P.octaaf > 0 ? '+' : '') + m.P.octaaf : '');
            micMelding.classList.toggle('fout', !!m.micStatus().fout);
        }
        function eigenKlanken() { try { return JSON.parse(localStorage.getItem(KLANKEN_OPSLAG) || '[]'); } catch (e) { return []; } }
        function alleKlanken() { return FABRIEK.concat(eigenKlanken()); }
        function vulKlanken() { klankSel.innerHTML = ''; alleKlanken().forEach((p, i) => klankSel.add(new Option(String(i + 1).padStart(2, '0') + '  ' + p.naam + (i >= FABRIEK.length ? '  (eigen)' : ''), i))); klankSel.value = klankNr; }
        klankSel.onchange = () => kiesKlank(parseInt(klankSel.value, 10));
        function kiesKlank(i) {
            const lijst = alleKlanken(); klankNr = ((i % lijst.length) + lijst.length) % lijst.length;
            const nieuw = Object.assign(leeg(), kopie(lijst[klankNr]));
            allesUit(); m.P = nieuw; klankSel.value = klankNr;
            zetBus(); toon(); zegScherm('Klank ' + (klankNr + 1));
            luisteraars.forEach(f => { try { f('klank', klankNr, false); } catch (e) {} });
        }
        vulKlanken(); zetBus(); toon();

        const luisteraars = new Set();
        const api = {
            noteOn, noteOff, allesUit,
            buig(x) { m.buig(x); },
            cc(nr, w) {
                const v = w / 127;
                if (nr === 1) wiel.offset.setTargetAtTime(v, c.currentTime, 0.01);
                else if (nr === 74) zet('filter.cutoff', v, true);
                else if (nr === 71) zet('filter.reso', v, true);
                else if (nr === 73) zet('aeg.a', 0.001 + v * v * 4, true);
                else if (nr === 72) zet('aeg.r', 0.01 + v * v * 5, true);
                else if (nr === 7) zet('amp.niveau', v, true);
            },
            zet, lees: (pad) => lees(m.P, pad), def: DEF, kiesKlank, klanken: () => alleKlanken().map(p => p.naam),
            luister(fn) { luisteraars.add(fn); return () => luisteraars.delete(fn); },
            licht(id) { Object.entries(modEls).forEach(([m, el]) => el.classList.toggle('demo-aan', m === id)); const el = modEls[id]; if (el) { el.classList.remove('dicht'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } },
            wijs(pad) { rooster.querySelectorAll('.wijs').forEach(e => e.classList.remove('wijs')); speel.querySelectorAll('.wijs').forEach(e => e.classList.remove('wijs')); const el = (velden[pad] && velden[pad].el) || speelKnoppen[pad]; if (el) { el.classList.add('wijs'); } },
            speelNoten: async (noten, ms, kracht) => { for (const n of noten) { noteOn(n, kracht || 0.8); await new Promise(r => setTimeout(r, ms * 0.85)); noteOff(n); await new Promise(r => setTimeout(r, ms * 0.15)); } },
            mic: () => ({ aan: m.micStatus().stroom, fout: m.micStatus().fout }),
            stemmenNu: () => [...stemmen.values()].filter(s => !s.los).length,
            niveau: () => { const b = new Float32Array(1024); kijkAn.getFloatTimeDomainData(b); let m = 0; for (const x of b) m = Math.max(m, Math.abs(x)); return m; },
            P: () => m.P, imp: () => stImp,
            // voor de DAW: een noot op tijd t (AudioContext-tijd) met een lengte, en de uitgang omleggen naar een spoor
            speelOp: m.speelOp,
            verbind: m.verbind, motor: m,
            sluit: () => weg()
        };

        // ================================================================ de indeling van je eigen synth
        // Dezelfde plaats voor dezelfde functie als op de microKORG, zodat wat je hier leert meteen op je toestel werkt.
        // Alleen de indeling volgt het toestel; vorm, kleur en merk zijn van Sisters with Transistors.
        const ES1 = [['VOICE', 'stem', 'Stemmen'], ['PITCH', 'stem', 'Toonhoogte en glijden'], ['OSC1', 'osc1', 'Oscillator 1'], ['OSC2', 'osc2', 'Oscillator 2'], ['MIXER', 'mix', 'Mengpaneel'], ['FILTER', 'filter', 'Filter'], ['FILTER EG', 'feg', 'Filter-envelope'], ['AMP', 'amp', 'Versterker'], ['AMP EG', 'aeg', 'Volume-envelope'], ['LFO1', 'lfo', 'LFO 1'], ['LFO2', 'lfo', 'LFO 2']];
        const ES2 = [['PATCH 1', 'patch', 'Patch 1'], ['PATCH 2', 'patch', 'Patch 2'], ['PATCH 3', 'patch', 'Patch 3'], ['PATCH 4', 'patch', 'Patch 4'], ['MOD FX', 'modfx', 'Modulatie-effect'], ['DELAY', 'echo', 'Echo'], ['EQ', 'echo', 'Toonregeling'], ['ARPEG A', 'arp', 'Arpeggiator'], ['ARPEG B', 'arp', 'Arpeggiator, stappen'], ['GLOBAL', null, 'Algemeen'], ['MIDI', null, 'Midi']];
        const PAGINA = {
            VOICE: ['stemmen', 'octaaf'], PITCH: ['octaaf', 'glide', 'osc1.fijn'], OSC1: ['osc1.golf', 'osc1.fijn'], OSC2: ['osc2.golf', 'osc2.mod', 'osc2.halve', 'osc2.fijn'], MIXER: ['mix.o1', 'mix.o2', 'mix.ruis'],
            FILTER: ['filter.soort', 'filter.cutoff', 'filter.reso', 'filter.egInt', 'filter.key'], 'FILTER EG': ['feg.a', 'feg.d', 'feg.s', 'feg.r'], AMP: ['amp.niveau', 'amp.pan', 'amp.vervorm', 'amp.aanslag'], 'AMP EG': ['aeg.a', 'aeg.d', 'aeg.s', 'aeg.r'],
            LFO1: ['lfo1.golf', 'lfo1.snel'], LFO2: ['lfo2.golf', 'lfo2.snel'], 'PATCH 1': ['patch.0.bron', 'patch.0.doel', 'patch.0.int'], 'PATCH 2': ['patch.1.bron', 'patch.1.doel', 'patch.1.int'], 'PATCH 3': ['patch.2.bron', 'patch.2.doel', 'patch.2.int'], 'PATCH 4': ['patch.3.bron', 'patch.3.doel', 'patch.3.int'],
            'MOD FX': ['modfx.soort', 'modfx.snel', 'modfx.diepte'], DELAY: ['echo.soort', 'echo.deel', 'echo.terug', 'echo.diepte'], EQ: ['eq.laag', 'eq.hoog'], 'ARPEG A': ['arp.soort', 'arp.bereik', 'arp.gate', 'arp.deel'], 'ARPEG B': ['arp.gate', 'arp.deel'], GLOBAL: [], MIDI: []
        };
        const kaart = document.createElement('div'); kaart.className = 'mkkaart'; k.plaat.insertBefore(kaart, boven);
        kaart.innerHTML = '<div class="mkkop"><b>Zoals op je microKORG</b><span>Elke knop staat op dezelfde plek als op je toestel. Kies links een pagina met EDIT SELECT, draai dan aan knop 1 tot 5. Op je toestel doe je precies hetzelfde.</span><button class="mini mkklap" title="De indeling verbergen of tonen">verbergen</button></div><div class="mkpaneel"></div><div class="mkhint"></div>';
        const mp = kaart.querySelector('.mkpaneel'), mkHint = kaart.querySelector('.mkhint');
        kaart.querySelector('.mkklap').onclick = (e) => { kaart.classList.toggle('dicht'); e.target.textContent = kaart.classList.contains('dicht') ? 'tonen' : 'verbergen'; };
        const vak = (cls, titel) => { const d = document.createElement('div'); d.className = 'mkvak ' + cls; if (titel) { const t = document.createElement('div'); t.className = 'mkvaktitel'; t.textContent = titel; d.appendChild(t); } mp.appendChild(d); return d; };
        // een draaiknop: slepen omhoog of omlaag, of scrollen; dubbelklik zet hem terug
        function draaiknop(ouder, label, krijg, zetW, tip) {
            const w = document.createElement('div'); w.className = 'mkknop'; w.title = tip || label; w.tabIndex = 0;
            w.innerHTML = '<i></i><b></b><span></span>'; ouder.appendChild(w);
            const tek = () => { const x = krijg(); if (!x) { w.classList.add('leeg'); w.querySelector('b').textContent = '–'; w.querySelector('span').textContent = ''; return; } w.classList.remove('leeg'); w.querySelector('i').style.transform = 'rotate(' + (-135 + 270 * x.deel) + 'deg)'; w.querySelector('b').textContent = x.label; w.querySelector('span').textContent = x.tekst; };
            let y0 = null, d0 = 0;
            w.addEventListener('pointerdown', e => { const x = krijg(); if (!x) return; e.preventDefault(); w.setPointerCapture(e.pointerId); y0 = e.clientY; d0 = x.deel; });
            w.addEventListener('pointermove', e => { if (y0 === null) return; zetW(Math.max(0, Math.min(1, d0 + (y0 - e.clientY) / 160))); tek(); });
            const los = () => { y0 = null; }; w.addEventListener('pointerup', los); w.addEventListener('pointercancel', los);
            w.addEventListener('wheel', e => { const x = krijg(); if (!x) return; e.preventDefault(); zetW(Math.max(0, Math.min(1, x.deel + (e.deltaY < 0 ? 1 : -1) * x.stap))); tek(); }, { passive: false });
            w.label = (t) => { let s = w.querySelector('em'); if (!s) { s = document.createElement('em'); w.appendChild(s); } s.textContent = t; };
            w.tek = tek; tek(); return w;
        }
        // een pad als knop: getal of keuze, uitgedrukt in 0..1
        const alsKnop = (pad) => () => {
            const d = DEF[pad]; if (!d) return null; const v = lees(m.P, pad);
            if (d.keuze) { const i = Math.max(0, d.keuze.findIndex(q => String(q[0]) === String(v))); return { deel: d.keuze.length > 1 ? i / (d.keuze.length - 1) : 0, stap: 1 / Math.max(1, d.keuze.length - 1), label: d.label, tekst: waardeTekst(pad, v) }; }
            return { deel: (v - d.min) / (d.max - d.min), stap: Math.max(d.stap / (d.max - d.min), 0.01), label: d.label, tekst: waardeTekst(pad, v) };
        };
        const zetPad = (pad) => (deel) => { const d = DEF[pad]; if (d.keuze) { const q = d.keuze[Math.round(deel * (d.keuze.length - 1))]; zet(pad, q[0], true); } else { let v = d.min + deel * (d.max - d.min); v = Math.round(v / d.stap) * d.stap; zet(pad, +v.toFixed(4), true); } };

        // links: volume en arpeggiator
        const vLinks = vak('mklinks', 'VOLUME · ARPEGGIATOR');
        const volK = draaiknop(vLinks, 'VOLUME', alsKnop('amp.niveau'), zetPad('amp.niveau'), 'VOLUME: hoe hard de synth klinkt'); 
        const tempoK = draaiknop(vLinks, 'TEMPO', () => ({ deel: (host.bpm() - 40) / 200, stap: 1 / 200, label: 'Tempo', tekst: Math.round(host.bpm()) + ' bpm' }), d => zetTempo(40 + Math.round(d * 200)), 'TEMPO: hoe snel de arpeggiator loopt'); 
        const arpAan = document.createElement('button'); arpAan.className = 'mkdruk'; arpAan.textContent = 'ARP ON/OFF'; arpAan.title = 'De arpeggiator aan of uit. Op je toestel: de knop onder TEMPO'; arpAan.onclick = () => zet('arp.aan', !m.P.arp.aan); vLinks.appendChild(arpAan);

        // midden links: de twee keuzeknoppen voor de pagina
        let pagina = 'FILTER';
        const vSel = vak('mkselect', 'EDIT SELECT');
        const kiesdraai = (lijst, naam) => {
            const w = document.createElement('div'); w.className = 'mkdraai'; vSel.appendChild(w);
            const schijf = document.createElement('div'); schijf.className = 'mkschijf'; schijf.innerHTML = '<i></i>'; w.appendChild(schijf);
            const ring = document.createElement('div'); ring.className = 'mkposities'; w.appendChild(ring);
            lijst.forEach(([kort, mod, nl], i) => { const b = document.createElement('button'); b.className = 'mkpos'; b.textContent = kort; b.title = kort + ': ' + nl + (mod ? '' : '. Dit regel je in de studio, niet in de synth'); b.onclick = () => kiesPagina(kort); b.dataset.p = kort; ring.appendChild(b); });
            const n = document.createElement('div'); n.className = 'mkdraainaam'; n.textContent = naam; w.appendChild(n);
            w.zet = () => { const i = lijst.findIndex(x => x[0] === pagina); schijf.classList.toggle('uit', i < 0); if (i >= 0) schijf.querySelector('i').style.transform = 'rotate(' + (-135 + 270 * i / (lijst.length - 1)) + 'deg)'; ring.querySelectorAll('.mkpos').forEach(b => b.classList.toggle('aan', b.dataset.p === pagina)); };
            return w;
        };
        const sel1 = kiesdraai(ES1, 'EDIT SELECT 1'), sel2 = kiesdraai(ES2, 'EDIT SELECT 2');

        // midden: de vijf knoppen, die doen wat de gekozen pagina zegt
        const vKnop = vak('mkvijf', 'KNOP 1 TOT 5');
        const vijf = [0, 1, 2, 3, 4].map(i => { let pad = null; const kk = draaiknop(vKnop, 'Knop ' + (i + 1), () => pad ? alsKnop(pad)() : null, d => { if (pad) zetPad(pad)(d); }); kk.label(String(i + 1)); kk.zetPad = (p) => { pad = p || null; kk.tek(); }; kk.pad = () => pad; return kk; });

        // rechts: programma's kiezen, octaaf en bewaren
        const vProg = vak('mkprog', 'PROGRAM');
        const bankRij = document.createElement('div'); bankRij.className = 'mkrij'; vProg.appendChild(bankRij);
        const bank = { nu: 'A' };
        ['A', 'B'].forEach(b => { const x = document.createElement('button'); x.className = 'mkdruk'; x.textContent = 'BANK ' + b; x.title = 'Bank ' + b + ': klank ' + (b === 'A' ? '1 tot 8' : '9 tot 16') + '. Op je toestel kies je eerst een groep met de grote knop, dan een nummer'; x.dataset.b = b; x.onclick = () => { bank.nu = b; tekenKaart(); }; bankRij.appendChild(x); });
        const vocB = document.createElement('button'); vocB.className = 'mkdruk'; vocB.textContent = 'SYNTH / VOCODER'; vocB.title = 'Wisselen tussen synth en vocoder. Op je toestel is dit de schakelaar bij PROGRAM'; vocB.onclick = () => zet('voc.aan', !m.P.voc.aan); bankRij.appendChild(vocB);
        const nrRij = document.createElement('div'); nrRij.className = 'mkrij mknummers'; vProg.appendChild(nrRij);
        for (let i = 1; i <= 8; i++) { const x = document.createElement('button'); x.className = 'mkdruk'; x.textContent = i; x.title = 'Programma ' + i + ' van deze bank'; x.onclick = () => kiesKlank((bank.nu === 'A' ? 0 : 8) + i - 1); nrRij.appendChild(x); }
        const ondRij = document.createElement('div'); ondRij.className = 'mkrij'; vProg.appendChild(ondRij);
        const knopje = (t, tip, fn) => { const x = document.createElement('button'); x.className = 'mkdruk'; x.textContent = t; x.title = tip; x.onclick = fn; ondRij.appendChild(x); return x; };
        knopje('OCTAVE ▼', 'Alles een octaaf lager. Op je toestel: OCTAVE SHIFT', () => zet('octaaf', Math.max(-2, m.P.octaaf - 1)));
        knopje('OCTAVE ▲', 'Alles een octaaf hoger. Op je toestel: OCTAVE SHIFT', () => zet('octaaf', Math.min(2, m.P.octaaf + 1)));
        knopje('WRITE', 'Je klank bewaren. Op je toestel: WRITE, dan het nummer, dan nog eens WRITE', () => [...klankVak.querySelectorAll('button')].find(b => b.textContent === 'Bewaar').click());

        // onder: de wielen links van het klavier
        const vWiel = vak('mkwielen', 'PITCH · MOD');
        const maakWiel = (naam, tip, terugveren, fn) => { const w = document.createElement('div'); w.className = 'mkwiel'; w.title = tip; w.innerHTML = '<i></i><span>' + naam + '</span>'; vWiel.appendChild(w); let y0 = null, v = terugveren ? 0.5 : 0; const st = () => { w.querySelector('i').style.top = (8 + (1 - v) * 64) + 'px'; }; st();
            w.addEventListener('pointerdown', e => { e.preventDefault(); w.setPointerCapture(e.pointerId); y0 = e.clientY; });
            w.addEventListener('pointermove', e => { if (y0 === null) return; v = Math.max(0, Math.min(1, v + (y0 - e.clientY) / 70)); y0 = e.clientY; st(); fn(v); });
            const los = () => { y0 = null; if (terugveren) { v = 0.5; st(); fn(v); } }; w.addEventListener('pointerup', los); w.addEventListener('pointercancel', los); return w; };
        maakWiel('PITCH', 'Toonhoogtewiel: duw omhoog of omlaag om de toon te buigen; laat los en hij veert terug', true, v => m.buig((v - 0.5) * 2));
        maakWiel('MOD', 'Modulatiewiel: hoe hoger, hoe meer beweging (standaard vibrato via patch 3)', false, v => wiel.offset.setTargetAtTime(v, c.currentTime, 0.01));

        function kiesPagina(p) {
            pagina = p; const x = ES1.concat(ES2).find(q => q[0] === p);
            const paden = PAGINA[p] || []; vijf.forEach((kk, i) => kk.zetPad(paden[i]));
            if (x && x[1]) api.licht(x[1]);
            mkHint.innerHTML = '';
            const b = document.createElement('b'); b.textContent = p + ' · ' + (x ? x[2] : ''); mkHint.appendChild(b);
            mkHint.appendChild(document.createTextNode(paden.length ? '  Knop ' + paden.map((q, i) => (i + 1) + ' = ' + DEF[q].label).join(', ') + '. Op je toestel: draai ' + (ES1.some(q => q[0] === p) ? 'EDIT SELECT 1' : 'EDIT SELECT 2') + ' naar ' + p + ' en gebruik dezelfde knoppen. [te verifiëren: welke knop wat doet kan per pagina iets anders liggen, het staat onder de knoppen gedrukt]' : '  Deze instellingen regelt de studio voor je, zoals midi en stemming.'));
            tekenKaart();
        }
        function tekenKaart() {
            sel1.zet(); sel2.zet(); vijf.forEach(kk => kk.tek()); volK.tek(); tempoK.tek();
            arpAan.classList.toggle('aan', !!m.P.arp.aan); vocB.classList.toggle('aan', !!m.P.voc.aan);
            bankRij.querySelectorAll('[data-b]').forEach(x => x.classList.toggle('aan', x.dataset.b === bank.nu));
            nrRij.querySelectorAll('button').forEach((x, i) => x.classList.toggle('aan', klankNr === (bank.nu === 'A' ? 0 : 8) + i));
        }
        luisteraars.add(() => tekenKaart());
        setTimeout(() => kiesPagina('FILTER'), 0);

        const weg = host.sluitBij('stemkast', k, () => {
            allesUit(); cancelAnimationFrame(loop); stopArp(); if (stImp) stImp.stop();
            document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true);
            if (opname) { try { opname.tap.disconnect(); opname.proc.disconnect(); } catch (e) {} }
            m.vernietig();
            const lp = document.getElementById('leerpadModal'); if (lp && SWT.leerpad) SWT.leerpad.sluit();
        });
        // een eerste akkoordje, zodat je meteen hoort dat hij leeft
        if (!SWT._stilOpenen) setTimeout(() => { if (!ingedrukt.length) api.speelNoten([60, 64, 67], 160, 0.6); }, 250);
        SWT._stilOpenen = false;
        return api;
    }
})();
