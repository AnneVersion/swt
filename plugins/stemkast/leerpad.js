'use strict';
/* Het Leerpad: stap voor stap door je eigen synth, naast de Stemkast.

   Elke stap heeft twee kanten. "Op je synth" zegt wat je op je eigen synth doet
   (geschreven bij de microKORG, met de namen die op het paneel staan). "Hier"
   laat hetzelfde horen en zien op de Stemkast. Is je synth via midi aangesloten,
   dan ziet het Leerpad wat je doet en vinkt de stap zelf af.

   Wat niet zeker is uit het paneel zelf, staat er als [na te kijken in de
   handleiding]. Liever een gat dan een fout. */
(function () {
    const OPSLAG = 'swt-leerpad-stand';
    const wacht = (ms) => new Promise(r => setTimeout(r, ms));
    async function draai(S, pad, naar, ms) {
        const van = S.lees(pad); const n = Math.max(1, Math.round(ms / 40));
        for (let i = 1; i <= n; i++) { if (!SWT.leerpad.loopt) return; S.zet(pad, van + (naar - van) * i / n); await wacht(40); }
    }
    const akkoord = [60, 64, 67];

    // wacht-functies: krijgen een midi-bericht, geven true als de stap gedaan is
    const W = {
        noot: (e) => e.soort === 'aan' && e.kanaal !== undefined,
        cc: (e) => e.soort === 'cc' && e.cc !== 64,
        programma: (e) => e.soort === 'programma',
        buiging: (e) => e.soort === 'buiging' || (e.soort === 'cc' && e.cc === 1),
        akkoord: (() => { const vast = new Set(); return (e) => { if (e.soort === 'aan' && e.kanaal !== undefined) vast.add(e.noot); if (e.soort === 'uit') vast.delete(e.noot); return vast.size >= 3; }; })(),
        snel: (() => { let tijden = []; return (e) => { if (e.soort !== 'aan' || e.kanaal === undefined) return false; tijden.push(e.tijd); tijden = tijden.filter(t => t > e.tijd - 1500); return tijden.length >= 6; }; })()
    };

    const LESSEN = [
        { titel: 'Aansluiten en het eerste geluid', stappen: [
            { kop: 'Twee kabels', synth: 'Je synth heeft twee soorten aansluitingen. Een audiokabel brengt het geluid naar je audio-interface: van OUTPUT L/MONO en R naar twee ingangen van de interface. Een midikabel brengt de toetsen naar de studio: van MIDI OUT van de synth naar MIDI IN van de interface.', hier: 'Open de plugin Midi (in het vak Spelen). Bij Aansluiting moet je audio-interface staan. Midi uit van de interface gaat naar MIDI IN van je synth, dan kan de studio ook klanken op je synth kiezen.', licht: 'stem' },
            { kop: 'Je synth horen', synth: 'Het geluid van je synth komt in de interface binnen. Zet daar direct monitoring aan (de knop of draaiknop voor monitor op de voorkant), en draai de gain van die ingangen open tot het lampje bij hard spelen net niet rood wordt.', hier: 'Hier hoef je niets te doen. De Stemkast speelt al via de studio.', licht: 'amp' },
            { kop: 'Speel een toets', synth: 'Speel een paar toetsen op je synth.', hier: 'Als de midi werkt, speelt de Stemkast mee en gaat deze stap vanzelf door. Zonder midi: speel met de muis op het klavier onderaan en klik op Volgende.', wacht: 'noot', gezien: 'Ik zie je toetsen binnenkomen.' }
        ] },
        { titel: 'Klanken kiezen', stappen: [
            { kop: 'Banken en nummers', synth: 'Met de grote draaiknop PROGRAM SELECT kies je een bank. Op het paneel staat bij elke stand een soort muziek. Met de acht knoppen PROGRAM NUMBER kies je een klank binnen die bank. Elke bank heeft een A- en een B-kant; het lampje bij A/B laat zien welke kant aan staat. Hoe je van kant wisselt: [na te kijken in de handleiding].', hier: 'Hier kies je een klank met de pijltjes naast het schermpje bovenaan. Luister naar de verschillen.', doe: async (S) => { for (const i of [0, 1, 2, 3]) { S.kiesKlank(i); await S.speelNoten([48, 55, 60, 64], 260); await wacht(300); } S.kiesKlank(0); } },
            { kop: 'Wissel van klank', synth: 'Kies een andere klank op je synth. Als je synth programmawissels via midi stuurt, ziet het Leerpad dat.', hier: 'Wordt er niets gezien, dan staat het versturen van programmawissels op je synth uit (instelling bij MIDI). Klik dan zelf op Volgende.', wacht: 'programma', gezien: 'Klankwissel gezien.' }
        ] },
        { titel: 'De vijf speelknoppen', stappen: [
            { kop: 'Cutoff', synth: 'In de speelstand hebben de vijf draaiknoppen onder het display een vaste taak, die staat onder de knop gedrukt. Knop 1 is CUTOFF: draai hem langzaam heen en weer terwijl je een toets vasthoudt.', hier: 'Cutoff opent en sluit het filter. Dicht is dof, open is helder. Kijk naar de eerste grote knop bovenaan.', wijs: 'filter.cutoff', licht: 'filter', doe: async (S) => { S.noteOn(48, 0.8); await draai(S, 'filter.cutoff', 0.15, 900); await draai(S, 'filter.cutoff', 0.9, 1600); await draai(S, 'filter.cutoff', 0.55, 700); S.noteOff(48); }, wacht: 'cc', gezien: 'Ik zie een draaiknop binnenkomen.' },
            { kop: 'Resonantie', synth: 'Knop 2 is RESONANCE. Zet hem halverwege en draai dan weer aan knop 1: de klank wordt nat en piepend.', hier: 'Resonantie zet een piek op de grens van het filter.', wijs: 'filter.reso', licht: 'filter', doe: async (S) => { S.zet('filter.reso', 0.75); S.noteOn(48, 0.8); await draai(S, 'filter.cutoff', 0.2, 900); await draai(S, 'filter.cutoff', 0.8, 1400); S.noteOff(48); S.zet('filter.reso', 0.15); S.zet('filter.cutoff', 0.55); }, wacht: 'cc' },
            { kop: 'Aanzet en loslaten', synth: 'Knop 3 is EG ATTACK: hoe langzaam een toon opkomt. Knop 4 is EG RELEASE: hoe lang een toon nadreunt als je loslaat. Draai knop 3 helemaal open en speel een akkoord: het zwelt aan als strijkers.', hier: 'Dat zijn de derde en vierde grote knop.', wijs: 'aeg.a', licht: 'aeg', doe: async (S) => { S.zet('aeg.a', 1.2); S.zet('aeg.r', 1.5); akkoord.forEach(n => S.noteOn(n, 0.7)); await wacht(1800); akkoord.forEach(n => S.noteOff(n)); await wacht(1600); S.zet('aeg.a', 0.005); S.zet('aeg.r', 0.3); }, wacht: 'cc' },
            { kop: 'Tempo', synth: 'Knop 5 is TEMPO: de snelheid van de arpeggiator en van de echo. Het lampje bij de knop knippert mee.', hier: 'Hier is het de vijfde grote knop, en die verandert het tempo van de hele studio.', wijs: 'tempo' },
            { kop: 'Terug naar de klank', synth: 'Het lampje ORIGINAL VALUE gaat aan als een knop weer precies op de bewaarde stand staat. Kies je de klank opnieuw, dan staat alles weer zoals het was: wat je draaide wordt pas bewaard als je dat zelf doet.', hier: 'Hier doet de knop Terug naar de klank hetzelfde.' }
        ] },
        { titel: 'Octaaf, buigen en moduleren', stappen: [
            { kop: 'Octaaf', synth: 'Met OCTAVE SHIFT UP en DOWN schuif je het klavier per octaaf omhoog of omlaag. Een lampje laat zien hoeveel.', hier: 'Hier zijn dat de knoppen Octaaf + en Octaaf −.', doe: async (S) => { for (const o of [-1, 0, 1, 0]) { S.zet('octaaf', o); await S.speelNoten([60, 67], 220); } } },
            { kop: 'De wielen', synth: 'Links naast de toetsen zitten twee wieltjes. Het ene buigt de toon (pitchbend), het andere voegt modulatie toe, meestal vibrato. Beweeg ze terwijl je een toets vasthoudt.', hier: 'De Stemkast volgt het buigwiel, en het modulatiewiel zit op patch 3 (vibrato).', licht: 'patch', wacht: 'buiging', gezien: 'Wiel gezien.' }
        ] },
        { titel: 'Bewerken: de twee keuzeknoppen', stappen: [
            { kop: 'EDIT SELECT', synth: 'Met de twee keuzeknoppen EDIT SELECT 1 en EDIT SELECT 2 kies je welk deel van de klank je bewerkt. De vijf draaiknoppen krijgen dan de taak uit de tabel op het paneel: lees de rij van de stand die je koos, kolom 1 tot 5. Zo terug naar de speelstand: [na te kijken in de handleiding].', hier: 'Hier staat elk deel als eigen blok, met dezelfde volgorde: stemmen, toonhoogte, oscillatoren, mengpaneel, filter, envelopes, LFO’s, patches, effecten en arpeggiator. Klik op de kop van een blok om het in of uit te klappen.' },
            { kop: 'Eén klank, twee lagen', synth: 'Met TIMBRE SELECT kies je welke van de twee lagen van een klank je bewerkt, als een klank er twee heeft.', hier: 'De Stemkast heeft één laag. Twee lagen maak je in de studio door twee pads op elkaar te zetten.' }
        ] },
        { titel: 'Oscillatoren en mengpaneel', stappen: [
            { kop: 'Oscillator 1', synth: 'Zet EDIT SELECT 1 op OSC1. Knop 1 kiest de golfvorm. Speel steeds dezelfde noot en luister naar elke golf.', hier: 'Luister: zaag, blok, driehoek, sinus, en de eigen golven van de Stemkast.', licht: 'osc1', wijs: 'osc1.golf', doe: async (S) => { S.zet('mix.o2', 0); for (const g of ['sawtooth', 'square', 'triangle', 'sine', 'stem', 'orgel', 'glas']) { S.zet('osc1.golf', g); await S.speelNoten([57], 520); } S.zet('osc1.golf', 'sawtooth'); S.zet('mix.o2', 0.7); } },
            { kop: 'Oscillator 2', synth: 'Zet EDIT SELECT 1 op OSC2. Hier zet je de tweede oscillator een paar halve tonen hoger of lager, stem je hem fijn, en kies je of hij met oscillator 1 samenwerkt (ringmodulatie of sync).', hier: 'Eerst iets ontstemd (breed), dan een kwint hoger, dan ringmodulatie (metaal).', licht: 'osc2', wijs: 'osc2.halve', doe: async (S) => { S.zet('mix.o2', 0.7); S.zet('osc2.golf', 'sawtooth'); S.zet('osc2.halve', 0); await draai(S, 'osc2.fijn', 25, 900); await S.speelNoten([48, 55], 500); S.zet('osc2.halve', 7); await S.speelNoten([48, 55], 500); S.zet('osc2.mod', 'ring'); S.zet('osc2.halve', 19); await S.speelNoten([60, 67], 600); S.zet('osc2.mod', 'uit'); S.zet('osc2.halve', 0); S.zet('osc2.fijn', 12); } },
            { kop: 'Mengpaneel', synth: 'Zet EDIT SELECT 1 op MIXER. Hier zet je hoe hard oscillator 1, oscillator 2 en de ruis zijn.', hier: 'Ruis erbij geeft adem en lucht.', licht: 'mix', wijs: 'mix.ruis', doe: async (S) => { S.noteOn(55, 0.7); await draai(S, 'mix.ruis', 0.6, 1200); await draai(S, 'mix.ruis', 0, 800); S.noteOff(55); } }
        ] },
        { titel: 'Filter en zijn envelope', stappen: [
            { kop: 'Soort filter', synth: 'Zet EDIT SELECT 1 op FILTER. Knop 1 kiest de soort filter, knop 2 de cutoff, knop 3 de resonantie, knop 4 hoeveel de filter-envelope meebeweegt.', hier: 'Laag steil, laag zacht, band en hoog, op dezelfde noot.', licht: 'filter', wijs: 'filter.soort', doe: async (S) => { for (const f of ['lp24', 'lp12', 'bp12', 'hp12']) { S.zet('filter.soort', f); await S.speelNoten([48, 60], 450); } S.zet('filter.soort', 'lp24'); } },
            { kop: 'Filter-envelope', synth: 'Zet EDIT SELECT 1 op FILTER EG. De vier knoppen zijn aanzet, verval, houd en loslaten van de beweging van het filter. Met een korte verval en weinig houd krijg je een "wauw" bij elke aanslag.', hier: 'Hoor het verschil tussen een korte en een lange filter-envelope.', licht: 'feg', wijs: 'feg.d', doe: async (S) => { S.zet('filter.cutoff', 0.25); S.zet('filter.egInt', 0.7); S.zet('feg.s', 0); S.zet('feg.d', 0.15); await S.speelNoten([48, 48, 55, 48], 300); S.zet('feg.d', 1.2); S.zet('feg.a', 0.6); await S.speelNoten([48], 1800); S.zet('feg.a', 0.01); S.zet('feg.d', 0.4); S.zet('feg.s', 0.4); S.zet('filter.egInt', 0.3); S.zet('filter.cutoff', 0.55); } }
        ] },
        { titel: 'Versterker en volume-envelope', stappen: [
            { kop: 'Versterker', synth: 'Zet EDIT SELECT 1 op AMP. Hier staan het volume, de plaats links-rechts en de vervorming.', hier: 'Vervorming maakt de klank rauw.', licht: 'amp', wijs: 'amp.vervorm', doe: async (S) => { S.noteOn(45, 0.8); await draai(S, 'amp.vervorm', 0.7, 1200); await draai(S, 'amp.vervorm', 0, 600); S.noteOff(45); } },
            { kop: 'Volume-envelope', synth: 'Zet EDIT SELECT 1 op AMP EG. Dezelfde vier knoppen, maar nu voor het volume. Verval kort en houd op nul geeft een plukje; alles lang geeft een vlakte.', hier: 'Eerst een plukje, dan een vlakte.', licht: 'aeg', wijs: 'aeg.s', doe: async (S) => { S.zet('aeg.a', 0.001); S.zet('aeg.d', 0.25); S.zet('aeg.s', 0); await S.speelNoten([60, 64, 67, 72], 260); S.zet('aeg.a', 0.9); S.zet('aeg.s', 0.9); S.zet('aeg.r', 1.4); akkoord.forEach(n => S.noteOn(n, 0.7)); await wacht(1800); akkoord.forEach(n => S.noteOff(n)); await wacht(1400); S.zet('aeg.a', 0.005); S.zet('aeg.d', 0.3); S.zet('aeg.s', 0.8); S.zet('aeg.r', 0.3); } }
        ] },
        { titel: 'LFO’s en patches', stappen: [
            { kop: 'LFO', synth: 'Zet EDIT SELECT 1 op LFO1 of LFO2. Knop 1 kiest de golf, knop 3 de snelheid. Een LFO doet zelf niets hoorbaars: je moet hem ergens aan koppelen.', hier: 'LFO 1 en LFO 2 staan in blok 9.', licht: 'lfo', wijs: 'lfo1.snel' },
            { kop: 'Patches', synth: 'Zet EDIT SELECT 2 op PATCH 1 tot 4. Per patch kies je een bron (bijvoorbeeld LFO 1) en een doel (bijvoorbeeld de cutoff), en hoeveel. Zo maak je vibrato, wah en golven.', hier: 'Patch 2 koppelt LFO 1 aan de cutoff: hoor de wah. Daarna patch 1 met LFO 2 op de toonhoogte: vibrato.', licht: 'patch', wijs: 'patch.1.int', doe: async (S) => { S.zet('lfo1.snel', 2); S.noteOn(52, 0.8); await draai(S, 'patch.1.int', 0.6, 1200); await wacht(1200); await draai(S, 'patch.1.int', 0, 400); await draai(S, 'patch.0.int', 0.08, 800); await wacht(1200); S.zet('patch.0.int', 0); S.noteOff(52); S.zet('lfo1.snel', 3); } }
        ] },
        { titel: 'Effecten', stappen: [
            { kop: 'Modulatie-effect', synth: 'Zet EDIT SELECT 2 op MOD FX. Kies het soort effect en draai de diepte op.', hier: 'Chorus, flanger, ensemble en phaser.', licht: 'modfx', wijs: 'modfx.soort', doe: async (S) => { S.zet('modfx.diepte', 0.7); for (const m of ['chorus', 'flanger', 'ensemble', 'phaser']) { S.zet('modfx.soort', m); akkoord.forEach(n => S.noteOn(n, 0.6)); await wacht(1100); akkoord.forEach(n => S.noteOff(n)); await wacht(300); } S.zet('modfx.diepte', 0.35); S.zet('modfx.soort', 'chorus'); } },
            { kop: 'Echo en toon', synth: 'Zet EDIT SELECT 2 op DELAY voor de echo, en op EQ voor laag en hoog.', hier: 'Een echo op de maat.', licht: 'echo', wijs: 'echo.diepte', doe: async (S) => { S.zet('echo.diepte', 0.6); S.zet('echo.terug', 0.5); await S.speelNoten([67, 72], 300); await wacht(1500); S.zet('echo.diepte', 0); S.zet('echo.terug', 0.3); } }
        ] },
        { titel: 'Arpeggiator', stappen: [
            { kop: 'Aanzetten', synth: 'Druk op ARPEGGIATOR ON/OFF en houd een akkoord vast. Met knop 5 (TEMPO) bepaal je de snelheid.', hier: 'Hier is het de knop Arpeggiator, met Vasthouden erbij: dan loopt hij door als je loslaat.', licht: 'arp', doe: async (S) => { S.zet('arp.aan', true); akkoord.forEach(n => S.noteOn(n, 0.7)); await wacht(2600); akkoord.forEach(n => S.noteOff(n)); S.zet('arp.aan', false); }, wacht: 'snel', gezien: 'Ik hoor je arpeggio.' },
            { kop: 'Soort en bereik', synth: 'Met EDIT SELECT 2 op ARPEG.A en ARPEG.B kies je de soort (omhoog, omlaag, heen en weer, toeval), het bereik in octaven, de lengte van de noten en welke stapjes meedoen.', hier: 'Heen en weer over twee octaven, en dan met stapjes uit voor een ritme.', licht: 'arp', wijs: 'arp.soort', doe: async (S) => { S.zet('arp.aan', true); S.zet('arp.soort', 'heen1'); S.zet('arp.bereik', 2); akkoord.forEach(n => S.noteOn(n, 0.7)); await wacht(2600); const st = S.P().arp.stappen; st[2] = 0; st[5] = 0; S.zet('arp.gate', 0.3); await wacht(2600); akkoord.forEach(n => S.noteOff(n)); st[2] = 1; st[5] = 1; S.zet('arp.gate', 0.6); S.zet('arp.bereik', 1); S.zet('arp.aan', false); } }
        ] },
        { titel: 'Vocoder', stappen: [
            { kop: 'De microfoon', synth: 'Steek de microfoon in AUDIO IN 1 en zet de schakelaar daar op MIC. Met VOLUME 1 regel je hoe hard je stem binnenkomt: het lampje AUDIO IN 1 moet meebewegen als je praat, niet steeds rood.', hier: 'De Stemkast gebruikt de microfoon van je laptop of interface. De browser vraagt één keer of dat mag.' },
            { kop: 'Praten door de synth', synth: 'Kies een klank uit de bank VOCODER. Houd een akkoord vast en praat of zing in de microfoon. Met FORMANT HOLD blijft de klankkleur van je laatste woord hangen, ook als je stopt met praten.', hier: 'Kies klank 08 Robotstem of 09 Fluisterkoor, houd een akkoord vast en praat. Formant schuift je stem omhoog of omlaag.', licht: 'voc', doe: async (S) => { S.kiesKlank(7); await wacht(400); }, wacht: 'akkoord', gezien: 'Akkoord gezien. Praat maar.' }
        ] },
        { titel: 'Bewaren en opnemen', stappen: [
            { kop: 'Je klank bewaren', synth: 'Druk op WRITE, kies met de bank-knop en de nummerknoppen de plek, en druk nog een keer op WRITE. Let op: de klank die op die plek stond is dan weg.', hier: 'Hier is het de knop Bewaar: je geeft je klank een naam, en met Naar bestand kun je hem delen.' },
            { kop: 'Opnemen in de studio', synth: 'Speel en neem op.', hier: 'Twee manieren. Opnemen naar pad onder de Stemkast neemt het geluid op. In de plugin Midi neemt Opnemen alleen de noten op: die kun je naar de pianorol van een pad zetten of als midi-bestand downloaden. Het geluid van je eigen synth neem je op met Opnemen wat je hoort in de studio, als de interface als microfoon is gekozen.' }
        ] }
    ];

    let paneel = null, S = null, afMidi = null, afSynth = null;
    const stand = (() => { try { return JSON.parse(localStorage.getItem(OPSLAG) || '{"les":0,"stap":0,"klaar":{}}'); } catch (e) { return { les: 0, stap: 0, klaar: {} }; } })();
    const bewaar = () => { try { localStorage.setItem(OPSLAG, JSON.stringify(stand)); } catch (e) {} };

    SWT.leerpad = {
        loopt: false,
        lessen: LESSEN,
        open(stemkast) {
            S = stemkast;
            if (paneel) { paneel.hidden = false; toon(); return; }
            paneel = document.createElement('aside'); paneel.id = 'leerpadModal'; paneel.className = 'leerpaneel';
            paneel.innerHTML = '<div class="lkop"><span class="lnaam">Leerpad</span><span class="lsub">je eigen synth, stap voor stap</span><button class="mini lsluit" title="Sluiten">&times;</button></div>' +
                '<details class="llijst"><summary>Alle lessen</summary><ol></ol></details>' +
                '<div class="lstap"><div class="lteller"></div><h3 class="lkoptekst"></h3>' +
                '<div class="lvak lsynth"><b>Op je synth</b><p></p></div>' +
                '<div class="lvak lhier"><b>Hier op het scherm</b><p></p></div>' +
                '<div class="lmidi"></div>' +
                '<div class="lknoppen"><button class="mini lvorige">◀ Vorige</button><button class="mini lhoor">▶ Laat horen</button><button class="mini lvolgende">Volgende ▶</button></div></div>';
            document.body.appendChild(paneel);
            paneel.querySelector('.lsluit').onclick = () => SWT.leerpad.sluit();
            paneel.querySelector('.lvorige').onclick = () => ga(-1);
            paneel.querySelector('.lvolgende').onclick = () => { stand.klaar[stand.les + '.' + stand.stap] = true; ga(1); };
            paneel.querySelector('.lhoor').onclick = () => speelDemo();
            const ol = paneel.querySelector('ol');
            LESSEN.forEach((l, i) => { const li = document.createElement('li'); const a = document.createElement('button'); a.className = 'llink'; a.textContent = l.titel; a.onclick = () => { stand.les = i; stand.stap = 0; bewaar(); toon(); }; li.appendChild(a); ol.appendChild(li); });
            afMidi = SWT.midi.luister(onMidi);
            if (!SWT.midi.toegang && navigator.permissions) navigator.permissions.query({ name: 'midi' }).then(r => { if (r.state === 'granted') SWT.midi.start(); }).catch(() => {});
            document.body.classList.add('metleerpad');
            toon();
        },
        sluit() { SWT.leerpad.loopt = false; if (afMidi) afMidi(); afMidi = null; if (paneel) paneel.remove(); paneel = null; document.body.classList.remove('metleerpad'); if (S) { S.licht(null); S.wijs(null); } },
        ga: (d) => ga(d),
        stand: () => stand
    };

    function huidig() { return LESSEN[stand.les].stappen[stand.stap]; }
    function ga(d) {
        SWT.leerpad.loopt = false;
        let l = stand.les, s = stand.stap + d;
        if (s >= LESSEN[l].stappen.length) { l++; s = 0; }
        if (s < 0) { l--; s = l >= 0 ? LESSEN[l].stappen.length - 1 : 0; }
        if (l >= LESSEN.length) { l = LESSEN.length - 1; s = LESSEN[l].stappen.length - 1; }
        if (l < 0) { l = 0; s = 0; }
        stand.les = l; stand.stap = s; bewaar(); toon();
    }
    function toon() {
        if (!paneel) return;
        const st = huidig(); const les = LESSEN[stand.les];
        const totaal = LESSEN.reduce((a, x) => a + x.stappen.length, 0);
        const nr = LESSEN.slice(0, stand.les).reduce((a, x) => a + x.stappen.length, 0) + stand.stap + 1;
        paneel.querySelector('.lteller').textContent = 'Les ' + (stand.les + 1) + ' van ' + LESSEN.length + ', ' + les.titel + '  ·  stap ' + nr + ' van ' + totaal;
        paneel.querySelector('.lkoptekst').textContent = st.kop;
        paneel.querySelector('.lsynth p').textContent = st.synth;
        paneel.querySelector('.lhier p').textContent = st.hier;
        paneel.querySelector('.lhoor').hidden = !st.doe;
        const m = paneel.querySelector('.lmidi');
        m.className = 'lmidi';
        if (st.wacht) {
            const aan = SWT.midi.ingangen().length > 0;
            m.textContent = aan ? 'Ik kijk mee via midi. Doe het op je synth, dan gaat deze stap vanzelf door.' : 'Midi is niet aangesloten. Doe het op je synth en klik op Volgende.';
            if (stand.klaar[stand.les + '.' + stand.stap]) { m.textContent = 'Deze stap heb je al gedaan.'; m.classList.add('goed'); }
        } else m.textContent = '';
        [...paneel.querySelectorAll('.llink')].forEach((a, i) => { a.classList.toggle('nu', i === stand.les); const klaar = LESSEN[i].stappen.every((_, j) => stand.klaar[i + '.' + j]); a.classList.toggle('klaar', klaar); });
        if (S) { S.licht(st.licht || null); S.wijs(st.wijs || null); }
    }
    async function speelDemo() {
        const st = huidig(); if (!st.doe || !S) return;
        if (SWT.leerpad.loopt) { SWT.leerpad.loopt = false; return; }
        SWT.leerpad.loopt = true; const b = paneel.querySelector('.lhoor'); b.classList.add('aan'); b.textContent = '■ Stop';
        try { await st.doe(S); } catch (e) { console.warn('leerpad', e); }
        SWT.leerpad.loopt = false; if (paneel) { b.classList.remove('aan'); b.textContent = '▶ Laat horen'; }
    }
    function onMidi(e) {
        if (!paneel) return;
        const st = huidig(); if (!st.wacht || e.bron === 'scherm') return;
        const f = W[st.wacht]; if (!f || !f(e)) return;
        const sleutel = stand.les + '.' + stand.stap; if (stand.klaar[sleutel] && paneel.querySelector('.lmidi').classList.contains('goed')) return;
        stand.klaar[sleutel] = true; bewaar();
        const m = paneel.querySelector('.lmidi');
        let wat = st.gezien || 'Gezien.';
        if (e.soort === 'cc') wat += ' Je synth stuurt deze knop als controller ' + e.cc + '.';
        m.textContent = '✓ ' + wat + ' Over een paar tellen ga ik door.'; m.classList.add('goed');
        const nu = stand.les + '.' + stand.stap;
        setTimeout(() => { if (paneel && stand.les + '.' + stand.stap === nu) ga(1); }, 2500);
    }
})();
