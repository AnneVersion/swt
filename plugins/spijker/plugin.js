'use strict';
/* De Spijker-sequencer, vernoemd naar Anne Spijker.

   Een drumcomputer met stapjes, zoals de oude ritmekasten: per geluid een rij van
   zestien knoppen, één knop per zestiende. Klik een knop aan en dat geluid klinkt
   op die plek in de maat. Drie stappen, van links naar rechts:

     1. Geluiden: begin met een drumstel of een djembe, zet een spoor met een geluid uit de
        catalogus (drumstel, djembe, percussie), of kies geluiden van je pads.
     2. Stapjes: klik aan waar elk geluid klinkt. Speel en Stop staan bovenaan.
     3. Naar de tijdlijn: het patroon komt als clip op een patroonspoor.

   Ritmes per genre (drumstel, djembe, Latijns) zetten hun eigen geluiden klaar.

   Onder de motorkap gebruikt hij de groepen van de studio (een ritme = een groep),
   zodat alles wat de rest van de studio met ritmes doet, blijft werken. Je ziet het
   woord groep hier niet: je werkt met een ritme. */
(function () {
    // ---------------------------------------------------------------- de geluiden
    // Elk geluid wordt uit het niets gemaakt met oscillatoren en ruis, zodat er altijd iets klinkt, ook zonder samples.
    // Een pad dat zo is gemaakt onthoudt zijn soort (pad.soort), zodat een ritme zijn geluiden terugvindt.
    const GELUIDEN = [
        { soort: 'kick', naam: 'Basdrum', groep: 'Drumstel' }, { soort: 'snare', naam: 'Snare', groep: 'Drumstel' },
        { soort: 'hihat', naam: 'Hihat', groep: 'Drumstel' }, { soort: 'hihat_open', naam: 'Hihat open', groep: 'Drumstel' },
        { soort: 'clap', naam: 'Klap', groep: 'Drumstel' }, { soort: 'rim', naam: 'Rimshot', groep: 'Drumstel' },
        { soort: 'tom_hoog', naam: 'Tom hoog', groep: 'Drumstel' }, { soort: 'tom_laag', naam: 'Tom laag', groep: 'Drumstel' },
        { soort: 'snare_gated', naam: 'Snare gated (Collins)', groep: 'Drumstel' }, { soort: 'tom_gated_hoog', naam: 'Tom gated hoog', groep: 'Drumstel' }, { soort: 'tom_gated_laag', naam: 'Tom gated laag', groep: 'Drumstel' },
        { soort: 'djembe_bas', naam: 'Djembe bas', groep: 'Djembe' }, { soort: 'djembe_toon', naam: 'Djembe toon', groep: 'Djembe' },
        { soort: 'djembe_slap', naam: 'Djembe slap', groep: 'Djembe' }, { soort: 'dundun', naam: 'Dundun (basdrum)', groep: 'Djembe' },
        { soort: 'bel', naam: 'Bel (kenken)', groep: 'Djembe' },
        { soort: 'conga_open', naam: 'Conga open', groep: 'Percussie' }, { soort: 'conga_slap', naam: 'Conga slap', groep: 'Percussie' },
        { soort: 'bongo_hoog', naam: 'Bongo hoog', groep: 'Percussie' }, { soort: 'bongo_laag', naam: 'Bongo laag', groep: 'Percussie' },
        { soort: 'koebel', naam: 'Koebel', groep: 'Percussie' }, { soort: 'shaker', naam: 'Shaker', groep: 'Percussie' },
        { soort: 'klok', naam: 'Houtblok (clave)', groep: 'Percussie' },
        { soort: 'guiro', naam: 'Güiro', groep: 'Caribisch' }, { soort: 'maracas', naam: 'Maracas', groep: 'Caribisch' }, { soort: 'timbaal_hoog', naam: 'Timbaal hoog', groep: 'Caribisch' }, { soort: 'timbaal_laag', naam: 'Timbaal laag', groep: 'Caribisch' }, { soort: 'tambora', naam: 'Tambora (merengue)', groep: 'Caribisch' },
        { soort: 'taiko', naam: 'Taiko (Japan)', groep: 'Wereld' }, { soort: 'shime', naam: 'Shime-daiko (Japan)', groep: 'Wereld' }, { soort: 'klankschaal', naam: 'Klankschaal (Tibet)', groep: 'Wereld' }, { soort: 'tingsha', naam: 'Tingsha (Tibet)', groep: 'Wereld' }
    ];
    const GELUID = Object.fromEntries(GELUIDEN.map(g => [g.soort, g]));

    async function maakDrum(soort) {
        const sr = 44100;
        const duur = { kick: 0.6, snare: 0.3, hihat: 0.12, hihat_open: 0.4, clap: 0.35, rim: 0.08, tom_hoog: 0.35, tom_laag: 0.5,
                       djembe_bas: 0.55, djembe_toon: 0.3, djembe_slap: 0.14, dundun: 0.7, bel: 0.3, snare_gated: 0.5, tom_gated_hoog: 0.55, tom_gated_laag: 0.6, taiko: 1.1, shime: 0.25, klankschaal: 3.5, tingsha: 2.5, guiro: 0.28, maracas: 0.14, timbaal_hoog: 0.3, timbaal_laag: 0.4, tambora: 0.35,
                       conga_open: 0.4, conga_slap: 0.1, bongo_hoog: 0.15, bongo_laag: 0.2, koebel: 0.3, shaker: 0.09, klok: 0.1 }[soort] || 0.3;
        const oc = new OfflineAudioContext(1, Math.ceil(sr * duur), sr);
        const ruis = () => { const b = oc.createBuffer(1, oc.length, sr); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = oc.createBufferSource(); s.buffer = b; return s; };
        const env = (piek, t0, uit, aan) => { const g = oc.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(piek, t0 + (aan || 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + uit); g.connect(oc.destination); return g; };
        const toon = (type, f0, f1, tVal, piek, uit, t0, aan) => { const o = oc.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0 || 0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, (t0 || 0) + tVal); o.connect(env(piek, t0 || 0, uit, aan)); o.start(t0 || 0); return o; };
        // gated reverb (de drumsound van Phil Collins, jaren tachtig): een dichte galmstaart van ruis die niet uitsterft maar na 'houd' seconden abrupt dichtgaat
        const gate = (piek, houd, f) => { const n = ruis(); const fl = oc.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = f; const hp = oc.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; const g = oc.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(piek, 0.012); g.gain.setValueAtTime(piek * 0.8, houd); g.gain.linearRampToValueAtTime(0.0001, houd + 0.018); n.connect(fl); fl.connect(hp); hp.connect(g); g.connect(oc.destination); n.start(0); };
        const ruisF = (type, f, q, piek, uit, t0, aan) => { const n = ruis(); const fl = oc.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q; n.connect(fl); fl.connect(env(piek, t0 || 0, uit, aan)); n.start(t0 || 0); };
        switch (soort) {
            case 'kick': toon('sine', 150, 45, 0.15, 1, 0.55); toon('triangle', 300, 90, 0.08, 0.35, 0.08); ruisF('lowpass', 2500, 0, 0.3, 0.015); break;
            case 'snare': ruisF('highpass', 1200, 0, 0.7, 0.22); toon('triangle', 185, 0, 0, 0.5, 0.12); break;
            case 'hihat': ruisF('highpass', 7000, 0, 0.5, 0.08); break;
            case 'hihat_open': ruisF('highpass', 6500, 0, 0.45, 0.36); break;
            case 'clap': [0, 0.012, 0.024, 0.04].forEach((t, k) => ruisF('bandpass', 1400, 1.2, 0.8, k === 3 ? 0.28 : 0.012, t)); break;
            case 'rim': toon('triangle', 820, 0, 0, 0.6, 0.04); ruisF('bandpass', 2600, 3, 0.5, 0.03); break;
            case 'tom_hoog': toon('sine', 240, 165, 0.2, 0.9, 0.3); ruisF('lowpass', 1500, 0, 0.15, 0.02); break;
            case 'tom_laag': toon('sine', 140, 85, 0.25, 0.95, 0.45); ruisF('lowpass', 1200, 0, 0.15, 0.02); break;
            case 'snare_gated': ruisF('highpass', 1000, 0, 0.8, 0.2); toon('triangle', 180, 0, 0, 0.5, 0.1); gate(0.45, 0.3, 3800); break;
            case 'tom_gated_hoog': toon('sine', 250, 150, 0.22, 0.9, 0.3); gate(0.4, 0.32, 2600); break;
            case 'tom_gated_laag': toon('sine', 150, 80, 0.28, 0.95, 0.4); gate(0.45, 0.36, 2000); break;
            // djembe: bas (de open slag in het midden van het vel), toon (open slag aan de rand), slap (de scherpe, aangeslagen rand)
            case 'djembe_bas': toon('sine', 92, 56, 0.2, 1, 0.55); toon('triangle', 184, 112, 0.12, 0.6, 0.2); toon('sine', 340, 250, 0.03, 0.45, 0.05); ruisF('lowpass', 1200, 0, 0.5, 0.025); break;
            case 'djembe_toon': toon('sine', 300, 272, 0.1, 0.9, 0.3); toon('triangle', 600, 545, 0.1, 0.3, 0.15); toon('sine', 900, 0, 0, 0.12, 0.08); ruisF('bandpass', 1800, 2, 0.3, 0.02); break;
            case 'djembe_slap': ruisF('highpass', 2200, 0, 0.9, 0.09); ruisF('bandpass', 4200, 5, 0.7, 0.06); toon('sine', 450, 400, 0.05, 0.35, 0.06); toon('triangle', 1000, 0, 0, 0.2, 0.04); ruisF('lowpass', 600, 0, 0.3, 0.015); break;
            case 'dundun': toon('sine', 110, 55, 0.3, 1, 0.65); toon('triangle', 220, 110, 0.15, 0.5, 0.2); ruisF('lowpass', 1000, 0, 0.45, 0.025); break;
            case 'bel': toon('square', 1150, 0, 0, 0.35, 0.25); toon('square', 1720, 0, 0, 0.2, 0.18); ruisF('highpass', 5000, 0, 0.2, 0.01); break;
            case 'conga_open': toon('sine', 205, 180, 0.12, 0.9, 0.36); toon('triangle', 410, 0, 0, 0.2, 0.1); ruisF('lowpass', 1500, 0, 0.15, 0.012); break;
            case 'conga_slap': ruisF('bandpass', 2000, 2, 0.8, 0.06); toon('sine', 260, 0, 0, 0.35, 0.04); break;
            case 'bongo_hoog': toon('sine', 430, 400, 0.05, 0.8, 0.13); ruisF('bandpass', 3000, 2, 0.25, 0.012); break;
            case 'bongo_laag': toon('sine', 270, 250, 0.06, 0.85, 0.18); ruisF('bandpass', 2200, 2, 0.2, 0.012); break;
            case 'koebel': toon('square', 560, 0, 0, 0.4, 0.28); toon('square', 845, 0, 0, 0.3, 0.2); break;
            case 'shaker': ruisF('bandpass', 6000, 1, 0.5, 0.08, 0, 0.012); break;
            case 'klok': toon('sine', 2500, 0, 0, 0.6, 0.06); toon('triangle', 1200, 0, 0, 0.3, 0.04); break;
            case 'guiro': [0, 0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.21].forEach((t, k) => ruisF('bandpass', 2400 + k * 120, 4, 0.5 * (1 - k * 0.08), 0.025, t)); break;
            case 'maracas': ruisF('highpass', 6500, 0, 0.55, 0.11, 0, 0.018); break;
            case 'timbaal_hoog': toon('sine', 340, 300, 0.06, 0.85, 0.26); ruisF('bandpass', 4000, 2, 0.35, 0.02); break;
            case 'timbaal_laag': toon('sine', 230, 200, 0.08, 0.9, 0.36); ruisF('bandpass', 3000, 2, 0.3, 0.02); break;
            case 'tambora': toon('sine', 140, 90, 0.15, 0.9, 0.3); ruisF('lowpass', 2500, 0, 0.3, 0.03); break;
            case 'taiko': toon('sine', 95, 48, 0.35, 1, 1); toon('triangle', 190, 96, 0.2, 0.5, 0.3); ruisF('lowpass', 900, 0, 0.5, 0.03); break;
            case 'shime': toon('sine', 420, 380, 0.04, 0.8, 0.12); ruisF('bandpass', 3200, 2, 0.5, 0.03); break;
            case 'klankschaal': toon('sine', 440, 0, 0, 0.7, 3.2); toon('sine', 1215, 0, 0, 0.35, 2.2); toon('sine', 2370, 0, 0, 0.18, 1.4); toon('sine', 443, 0, 0, 0.35, 3.2); ruisF('highpass', 3000, 0, 0.15, 0.01); break;
            case 'tingsha': toon('sine', 2650, 0, 0, 0.6, 2.2); toon('sine', 2662, 0, 0, 0.4, 2.2); toon('sine', 5400, 0, 0, 0.2, 1); ruisF('highpass', 6000, 0, 0.3, 0.008); break;
            default: toon('sine', 200, 100, 0.1, 0.8, 0.3);
        }
        const buf = await oc.startRendering();
        // normaliseer: elk geluid even hard (piek 0,9), anders valt een zachte sinus weg naast een scherpe slap
        const d = buf.getChannelData(0); let piek = 0; for (let i = 0; i < d.length; i++) piek = Math.max(piek, Math.abs(d[i]));
        if (piek > 0) { const f = 0.9 / piek; for (let i = 0; i < d.length; i++) d[i] *= f; }
        return buf;
    }

    // ---------------------------------------------------------------- de ritmes
    // Elke rij: het geluid (soort) en de stapjes. Een ritme zet de geluiden die het mist zelf op lege pads.
    // 16 stapjes = zestienden in 4/4 (raster 5); 12 stapjes = triolen, voor 12/8 (raster 6). De djembe- en
    // Latijns-Amerikaanse partijen zijn benaderingen van de begeleidingspartij, bedoeld om mee te beginnen.
    const R = (soort, p) => ({ soort, p });
    const SJABLONEN = [
        // drumstel
        { groep: 'Drumstel', naam: 'Vier op de vloer', uitleg: 'Een basdrum op elke tel: de motor van house en disco. De klap op 2 en 4, de hihat tussen de tellen in.', rijen: [R('kick', '1000100010001000'), R('clap', '0000100000001000'), R('hihat', '0010001000100010')] },
        { groep: 'Drumstel', naam: 'Rock', uitleg: 'Basdrum op 1 en 3, snare op 2 en 4: de zware tellen tegen de lichte. Hihat op elke achtste.', rijen: [R('kick', '1000000010000000'), R('snare', '0000100000001000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Halve tijd', uitleg: 'De snare pas op tel 3: hetzelfde tempo voelt half zo snel en zwaarder.', rijen: [R('kick', '1000000000100000'), R('snare', '0000000010000000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Breakbeat', uitleg: 'De basdrum valt net naast de tel (gesyncopeerd), de snare blijft op 2 en 4. Daardoor springt het.', rijen: [R('kick', '1000000100100000'), R('snare', '0000100000001000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Shuffle', uitleg: 'Lang-kort, lang-kort: de swing van blues en hiphop. Elke tel in drieën, de middelste overgeslagen.', rijen: [R('kick', '1000000010000000'), R('snare', '0000100000001000'), R('hihat', '1001101001101001')] },
        { groep: 'Drumstel', naam: 'Hiphop (boom bap)', uitleg: 'Een zware basdrum die net voor tel 3 nog eens valt, de snare strak op 2 en 4, hihat op de achtsten.', rijen: [R('kick', '1000001000100000'), R('snare', '0000100000001000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Funk', uitleg: 'Zestiende hihat, een basdrum die om de tel heen speelt en een snare die af en toe een slag vooruit neemt.', rijen: [R('kick', '1000001010000010'), R('snare', '0000100000001001'), R('hihat', '1111111111111111'), R('hihat_open', '0000000000000010')] },
        { groep: 'Drumstel', naam: 'Reggae (one drop)', uitleg: 'Tel 1 blijft leeg: basdrum en rimshot vallen samen op tel 3. De hihat tikt de achtsten.', rijen: [R('kick', '0000000010000000'), R('rim', '0000000010000000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Drum & bass', uitleg: 'Twee maten in een: basdrum op 1 en de "en" van 2, snare op 2 en 4, op hoog tempo (170).', rijen: [R('kick', '1000000000100000'), R('snare', '0000100000001000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Boogie (disco)', uitleg: 'Vier op de vloer, de open hihat op elke "en", de klap op 2 en 4 en een shaker eronder: de boogie van eind jaren zeventig.', rijen: [R('kick', '1000100010001000'), R('clap', '0000100000001000'), R('hihat_open', '0010001000100010'), R('hihat', '1000100010001000'), R('shaker', '1111111111111111')] },
        { groep: 'Drumstel', naam: 'Billie Jean-stijl', uitleg: 'Het patroon dat een heel nummer draagt: basdrum op 1 en 3, snare op 2 en 4, hihat strak op de achtsten, verder niets. Alles zit in de strakheid.', rijen: [R('kick', '1000000010000000'), R('snare', '0000100000001000'), R('hihat', '1010101010101010')] },
        { groep: 'Drumstel', naam: 'Motown', uitleg: 'De snare op alle vier de tellen, een tamboerijn op de achtsten en een basdrum die meeloopt: de motor van Motown.', rijen: [R('kick', '1000100010001000'), R('snare', '1000100010001000'), R('shaker', '1010101010101010'), R('hihat', '0010001000100010')] },
        { groep: 'Drumstel', naam: 'Phil Collins-stijl (gated)', uitleg: 'Twee maten: een kale beat met de gated snare, en in de tweede maat de bekende roffel over de toms, met die abrupt afgekapte galm.', maten: 2, rijen: [R('kick', '10000000100000001000000010000000'), R('snare_gated', '00001000000010000000100000000000'), R('hihat', '10101010101010101010101010101010'), R('tom_gated_hoog', '00000000000000000000000011110000'), R('tom_gated_laag', '00000000000000000000000000001111')] },
        { groep: 'Drumstel', naam: 'Afrobeat', uitleg: 'De basdrum speelt met de clave mee, de hihat heeft een gaatje in elke tel: zo krijgt het lucht.', rijen: [R('kick', '1000001000001000'), R('snare', '0000100000001000'), R('hihat', '1011101110111011'), R('shaker', '0010001000100010')] },
        // djembe (West-Afrika): bas in het midden, toon aan de rand, slap scherp aan de rand; de dundun draagt, de bel houdt de tijd
        { groep: 'Djembe', naam: 'Kuku', uitleg: 'Uit Guinee, oorspronkelijk een dans van de vrouwen na het vissen. De begeleiding wisselt bas, toon en slap af; de bel houdt de achtsten.', rijen: [R('djembe_bas', '1000000010000000'), R('djembe_toon', '0011000000110000'), R('djembe_slap', '0000010100000101'), R('dundun', '1000000010000010'), R('bel', '1010101010101010')] },
        { groep: 'Djembe', naam: 'Djolé', uitleg: 'Een maskerdans uit Sierra Leone en Guinee, feestelijk en open. Bas op 1, toon en slap om de beurt op de lichte tellen.', rijen: [R('djembe_bas', '1000100000001000'), R('djembe_toon', '0010001000100010'), R('djembe_slap', '0000100001000100'), R('dundun', '1000000010001000'), R('bel', '1010101010101010')] },
        { groep: 'Djembe', naam: 'Kassa', uitleg: 'Het ritme van de oogst in Guinee: de spelers begeleiden de boeren op het land. Toon en slap vallen net na de tel.', rijen: [R('djembe_bas', '1000001000001000'), R('djembe_toon', '0100010001000100'), R('djembe_slap', '0010000100100001'), R('dundun', '1000001000001000'), R('bel', '1001001010010010')] },
        { groep: 'Djembe', naam: 'Fanga', uitleg: 'Een welkomstritme uit Liberia, in veel lessen het eerste ritme dat je leert. Rustig en ruim, met veel bas.', rijen: [R('djembe_bas', '1000000010100000'), R('djembe_toon', '0010100000001010'), R('djembe_slap', '0001000101000001'), R('dundun', '1000000010000000'), R('bel', '1010101010101010')] },
        { groep: 'Djembe', naam: 'Soli (12/8)', uitleg: 'Het ritme van de initiatie in Guinee, in twaalf achtsten: elke tel in drieën. De bel speelt het bekende patroon van lang-lang-kort.', maatdeel: 6, rijen: [R('djembe_bas', '100000100000'), R('djembe_toon', '001001000010'), R('djembe_slap', '010000010100'), R('dundun', '100100000100'), R('bel', '101101101101')] },
        { groep: 'Djembe', naam: 'Tiriba (12/8)', uitleg: 'Een feestritme van de Landouma in Guinee, in twaalf achtsten. Weinig slagen, veel ruimte: luister naar de bel.', maatdeel: 6, rijen: [R('djembe_bas', '100100000000'), R('djembe_toon', '000000101000'), R('djembe_slap', '001000010010'), R('dundun', '100000100100'), R('bel', '101101101101')] },
        // Caribisch
        { groep: 'Caribisch', naam: 'Calypso', uitleg: 'Trinidad: de basdrum met een huppel, conga en koebel in de clave, maracas op de zestienden.', rijen: [R('kick', '1000001010000000'), R('conga_open', '0010001000100010'), R('koebel', '1001001010010010'), R('maracas', '1111111111111111')] },
        { groep: 'Caribisch', naam: 'Soca', uitleg: 'Sneller en strakker dan calypso: vier op de vloer, snare op 2 en 4, koebel en güiro erbovenop.', rijen: [R('kick', '1000100010001000'), R('snare', '0000100000001000'), R('koebel', '1010101010101010'), R('guiro', '1000100010001000'), R('shaker', '0010001000100010')] },
        { groep: 'Caribisch', naam: 'Reggaeton (dembow)', uitleg: 'Het dembow-patroon: basdrum op elke tel, de snare steeds net ernaast. Het hele genre hangt eraan.', rijen: [R('kick', '1000100010001000'), R('snare', '0001001000010010'), R('hihat', '1010101010101010')] },
        { groep: 'Caribisch', naam: 'Merengue', uitleg: 'Dominicaanse Republiek: de tambora slaat de maat, de güira (hier güiro) de achtsten, de conga vult.', rijen: [R('tambora', '1000100010001000'), R('guiro', '1010101010101010'), R('conga_open', '0010001000100011'), R('timbaal_laag', '0000000000001000')] },
        { groep: 'Caribisch', naam: 'Ska', uitleg: 'Jamaica, de voorloper van reggae: snel, met de open hihat op elke "en".', rijen: [R('kick', '1000100010001000'), R('snare', '0000100000001000'), R('hihat_open', '0010001000100010'), R('rim', '0010001000100010')] },
        { groep: 'Caribisch', naam: 'Salsa (timbales)', uitleg: 'De timbales spelen de cascara op de rand, de koebel de maat, de conga de tumbao.', rijen: [R('timbaal_hoog', '1010010110100101'), R('timbaal_laag', '0000000000000010'), R('koebel', '1000100010001000'), R('conga_open', '0000000000000011'), R('conga_slap', '0000100000000000'), R('klok', '1001001000101000')] },
        // Japan en Tibet
        { groep: 'Wereld', naam: 'Taiko (Japan)', uitleg: 'De grote trom (o-daiko) op de zware tellen, de kleine shime-daiko op de achtsten, en een klankschaal die een maat lang nazingt.', rijen: [R('taiko', '1000001000001000'), R('shime', '1010101010101010'), R('klankschaal', '1000000000000000')] },
        { groep: 'Wereld', naam: 'Tibet (meditatie)', uitleg: 'Heel langzaam: de klankschaal op tel 1, de tingsha op tel 3, meer niet. Zet het tempo laag.', rijen: [R('klankschaal', '1000000000000000'), R('tingsha', '0000000010000000')] },
        // Latijns-Amerikaans en Afro-Cubaans
        { groep: 'Latijns', naam: 'Clave 3-2 (son)', uitleg: 'De sleutel van de Cubaanse muziek: drie slagen in de eerste maat, twee in de tweede. Alles draait om dit patroon.', rijen: [R('klok', '1001001000101000'), R('conga_open', '0000001000000010'), R('conga_slap', '0010000000100000'), R('shaker', '1010101010101010')] },
        { groep: 'Latijns', naam: 'Bossa nova', uitleg: 'Uit Rio: de basdrum wiegt in de clave, de rimshot speelt de clave, de hihat houdt het zacht op de achtsten.', rijen: [R('kick', '1001001010010010'), R('rim', '0010010000100100'), R('hihat', '1010101010101010')] },
        { groep: 'Latijns', naam: 'Samba', uitleg: 'De surdo (grote trom) op 2 en 4, de shaker op elke zestiende, de agogo-bel in de clave: het hart van de batucada.', rijen: [R('tom_laag', '0000100000001000'), R('shaker', '1111111111111111'), R('bel', '1001001010010010'), R('conga_slap', '0010001000100010')] },
        { groep: 'Latijns', naam: 'Tumbao (conga)', uitleg: 'De begeleiding van de conga in salsa: open slagen op de "en" van 4 en op 4, de slap op 2.', rijen: [R('conga_open', '0000000000000011'), R('conga_slap', '0000100000000000'), R('klok', '1001001000101000'), R('bongo_hoog', '0010001000100010')] },
        { groep: 'Latijns', naam: 'Bongo (martillo)', uitleg: 'Het hamertje: de bongo tikt de achtsten, hoog en laag om de beurt, met een accent op de "en" van 4.', rijen: [R('bongo_hoog', '1010101010101010'), R('bongo_laag', '0000001000000010'), R('koebel', '1000100010001000')] }
    ];

    SWT.spijkerSjablonen = () => SJABLONEN;
    SWT.registreer({
        id: 'spijker', naam: 'Spijker-sequencer', knop: 'Spijker-sequencer',
        uitleg: 'Drumcomputer met stapjes, vernoemd naar Anne Spijker: kies geluiden, klik de stapjes aan, zet het patroon op de tijdlijn',
        open(host) {
            const k = host.kast({ id: 'spijker', model: 'Spijker-sequencer', naar: 'Drumcomputer met stapjes, vernoemd naar Anne Spijker', breedte: 1180 });
            const st = { n: groepen.length ? 0 : -1 };
            const el = (tag, klas, html) => { const e = document.createElement(tag); if (klas) e.className = klas; if (html !== undefined) e.innerHTML = html; return e; };
            const knop = (tekst, titel, doe, klas) => { const b = el('button', 'mini' + (klas ? ' ' + klas : ''), tekst); b.title = titel; b.onclick = doe; return b; };

            const wegwijzer = el('ol', 'spwegwijzer'); k.plaat.appendChild(wegwijzer);
            const bedien = el('div', 'spbedien'); k.plaat.appendChild(bedien);
            const raster = el('div', 'spijkerraster spraster'); k.plaat.appendChild(raster);
            const onder = el('div', 'spijkerbalk sponder'); k.plaat.appendChild(onder);
            const uitleg = el('p', 'notenuitleg spuitleg'); k.plaat.appendChild(uitleg);
            // de pads horen bij de sequencer (Anne, 11-11-2026): het padvak komt in dit venster en gaat bij het sluiten terug
            const padsM = el('div', 'sppads'); const padsKop = el('div', 'spkop'); padsKop.textContent = 'Pads'; padsM.appendChild(padsKop);
            padsKop.appendChild(knop('Pads en groepen (meer)', 'Maat en quantize, de padlus, groepen, meerdere pads tegelijk, willekeurig spelen', () => SWT.openPlugin('padbank')));
            const kastEl = document.getElementById('kast'); const kastOuder = kastEl ? kastEl.parentElement : null; const kastVolgende = kastEl ? kastEl.nextSibling : null;
            if (kastEl) padsM.appendChild(kastEl);
            k.plaat.appendChild(padsM);
            const zeg = (t) => { uitleg.textContent = t; };

            const groep = () => groepen[st.n];
            const geluiden = () => (st.n >= 0 ? padsVanGroep(st.n).filter(i => pads[i] && pads[i].buffer) : []);
            function bewaar() { try { bewaarGroepNamen(); } catch (e) {} try { if (typeof tekenRitme === 'function') tekenRitme(st.n); } catch (e) {} try { tekenAlles(); } catch (e) {} try { bewaarAlles(); } catch (e) {} try { SWT.dawHerteken && SWT.dawHerteken(); } catch (e) {} }
            // de groep voor een ritme: de gekozen groep als die leeg is of al een ritme is; anders (bijvoorbeeld de groep Bas met
            // een baslijn erin, op random) een nieuwe groep met de naam van het ritme of de set (Anne, 11-11-2026: "dit werkt nog niet lekker")
            function zorgRitme(naam) {
                const g = groep(); if (g && (!geluiden().length || g.modus === 'patroon')) return g;
                st.n = nieuweGroep(naam || ('Ritme ' + (groepen.length + 1))); groep().modus = 'patroon'; groep().maatdeel = 5; bewaar(); return groep();
            }

            // een geluid uit de catalogus op een leeg pad, in dit ritme; geeft het padnummer, of -1 als er geen pad vrij is
            async function maakPad(soort) {
                const g = zorgRitme(); const def = GELUID[soort]; if (!def) return -1;
                let j = -1; for (let n = 0; n < pads.length; n++) if (!pads[n].buffer) { j = n; break; }
                if (j < 0) return -1;
                const buf = await maakDrum(soort);
                pads[j].buffer = buf; pads[j].naam = def.naam; pads[j].soort = soort; pads[j].midi = null; pads[j].keten = []; pads[j].effect = 'geen'; pads[j].bewaard = null; pads[j].pitch = 0; pads[j].groep = st.n; ritmeRij(g, j);
                return j;
            }
            // het pad in dit ritme met dit geluid (op soort, anders op naam)
            const padMet = (soort) => { const def = GELUID[soort]; return geluiden().find(i => pads[i].soort === soort || (def && pads[i].naam === def.naam)); };
            async function zetSet(soorten, melding, naam, standaard) {
                const g = zorgRitme(naam); const cx = SWT.host.ctx(); if (cx.state !== 'running') { try { await cx.resume(); } catch (e) {} }
                const vrij = pads.filter(p => !p.buffer).length;
                if (vrij < soorten.filter(x => padMet(x) === undefined).length) { zeg('Er zijn geen ' + soorten.length + ' lege pads meer. Haal een paar pads leeg, of kies hieronder geluiden die je al hebt.'); return; }
                for (const soort of soorten) if (padMet(soort) === undefined) await maakPad(soort);
                g.modus = 'patroon'; if (!g.maatdeel || g.maatdeel < 3) g.maatdeel = 5;
                // zonder stapjes zou de beat willekeurig spelen: een set begint daarom met een echt ritme
                if (standaard && typeof ritmeHeeftIets === 'function' && !ritmeHeeftIets(g)) { await zetRitme(standaard); zeg(melding + ' Het ritme ' + standaard.naam + ' staat alvast klaar; kies hieronder een ander, of verander de stapjes.'); return; }
                bewaar(); teken(); zeg(melding);
            }
            const drumstel = () => zetSet(['kick', 'snare', 'hihat', 'clap'], 'Er staat een drumstel klaar: basdrum, snare, hihat en klap. Klik op een naam om hem te horen, en klik de stapjes aan. Of kies hieronder een ritme.', 'Drumstel', SJABLONEN.find(x => x.groep === 'Drumstel'));
            const djembe = () => zetSet(['djembe_bas', 'djembe_toon', 'djembe_slap', 'dundun', 'bel'], 'Een djembe-groep: bas, toon en slap op de djembe, een dundun eronder en een bel voor de tijd. Kies hieronder een ritme (Kuku, Djolé, Kassa, Fanga, Soli, Tiriba) of klik zelf de stapjes aan.', 'Djembe', SJABLONEN.find(x => x.groep === 'Djembe'));
            // een ritme uit de lijst: de geluiden die het ritme nodig heeft komen erbij, de stapjes worden gezet
            async function zetRitme(sjab) {
                const g = zorgRitme(sjab.naam); const cx = SWT.host.ctx(); if (cx.state !== 'running') { try { await cx.resume(); } catch (e) {} }
                const r = ritmeVan(g); g.maatdeel = sjab.maatdeel || 5; r.maten = sjab.maten || 1;
                const per = stappenPerMaat(g) * r.maten;
                const nodig = sjab.rijen.filter(x => !padMet(x.soort)).length, vrij = pads.filter(p => !p.buffer).length;
                if (nodig > vrij) { zeg('Dit ritme heeft ' + nodig + ' nieuwe geluiden nodig, maar er zijn nog maar ' + vrij + ' lege pads. Haal een paar pads leeg.'); return; }
                geluiden().forEach(i => { r.rijen[i] = []; ritmeRij(g, i); });
                // geluiden zonder soort (je eigen opnames) krijgen de rijen op volgorde; alleen als die er niet zijn komen er nieuwe pads
                // een pad uit de catalogus herkent zich ook aan zijn naam (na herladen is pad.soort weg)
                const getypt = (i) => { if (!pads[i].soort) { const q = GELUIDEN.find(q => q.naam === pads[i].naam); if (q) pads[i].soort = q.soort; } return !!pads[i].soort; };
                geluiden().forEach(getypt);
                // elke rij van het ritme krijgt zijn eigen geluid uit de catalogus; ontbreekt het, dan komt het op een leeg pad
                // (Anne, 11-11-2026: "djembe geeft niet de djembe geluiden"). Je eigen geluiden blijven staan, met lege rijen.
                for (const x of sjab.rijen) {
                    let i = padMet(x.soort);
                    if (i === undefined) i = await maakPad(x.soort);
                    if (i === undefined || i < 0) continue;
                    r.rijen[i] = []; const rij = ritmeRij(g, i); for (let k2 = 0; k2 < per; k2++) rij[k2] = x.p[k2] === '1' ? 1 : (x.p[k2] === '2' ? 2 : 0);
                }
                g.modus = 'patroon'; bewaar(); teken(); zeg(sjab.naam + ': ' + sjab.uitleg + (sjab.maatdeel === 6 ? ' Het raster staat op triolen: twaalf stapjes, drie per tel.' : ''));
            }

            function teken() {
                const g = groep(); const gs = geluiden();
                // wegwijzer: waar je bent
                const fase = !g || !gs.length ? 1 : (ritmeHeeftIets(g) ? 3 : 2);
                wegwijzer.innerHTML = '';
                [['Geluiden', 'Begin met een drumstel, of kies geluiden van je pads'], ['Stapjes', 'Klik aan waar elk geluid klinkt, en druk op Speel'], ['Naar de tijdlijn', 'Zet het patroon als clip in je nummer']]
                    .forEach(([t, u], i) => { const li = el('li', i + 1 === fase ? 'nu' : (i + 1 < fase ? 'klaar' : ''), '<b>' + (i + 1) + '</b> ' + t); li.title = u; wegwijzer.appendChild(li); });

                // bedieningsbalk
                bedien.innerHTML = '';
                const speelt = !!(g && g.beat);
                const sp = knop(speelt ? '■ Stop' : '▶ Speel', speelt ? 'Stop het ritme' : 'Speel dit ritme in een lus, op het tempo van de studio', async () => {
                    if (!g || !gs.length) { zeg('Er zijn nog geen geluiden. Klik eerst op Begin met een drumstel.'); return; }
                    const cx = SWT.host.ctx(); if (cx.state !== 'running') { try { await cx.resume(); } catch (e) {} }
                    g.modus = 'patroon'; await zetBeat(st.n, !g.beat); teken();
                    if (g.beat) { zeg(ritmeHeeftIets(g) ? 'Het ritme speelt in een lus. De rode rand loopt mee met de stap die je hoort.' : 'Het ritme loopt, maar er staan nog geen stapjes aan. Klik een paar knoppen aan.'); SWT.luisterCheck && ritmeHeeftIets(g) && SWT.luisterCheck(null, 1, null); }
                }, 'spspeel' + (speelt ? ' aan' : ''));
                bedien.appendChild(sp);
                const tl = el('label', 'spveld', '<span>Tempo</span>'); const ti = el('input'); ti.type = 'number'; ti.min = 40; ti.max = 220; ti.value = Math.round(host.bpm()); ti.title = 'Slagen per minuut, hetzelfde tempo als de hele studio';
                ti.onchange = () => { const v = Math.max(40, Math.min(220, +ti.value || 100)); ti.value = v; const veld = document.getElementById('bpm'); if (veld) { veld.value = v; veld.dispatchEvent(new Event('input', { bubbles: true })); veld.dispatchEvent(new Event('change', { bubbles: true })); } else bpm = v; };
                tl.appendChild(ti); bedien.appendChild(tl);

                const rl = el('label', 'spveld', '<span>Ritme</span>'); const rs = el('select'); rs.title = 'Je kunt meerdere ritmes maken, bijvoorbeeld een voor het couplet en een voor het refrein';
                groepen.forEach((x, n) => rs.add(new Option(x.naam, n))); if (!groepen.length) rs.add(new Option('nog geen ritme', -1)); rs.value = String(st.n);
                rs.onchange = () => { st.n = +rs.value; teken(); }; rl.appendChild(rs);
                rl.appendChild(knop('+ Nieuw', 'Een nieuw, leeg ritme', () => { st.n = nieuweGroep('Ritme ' + (groepen.length + 1)); groep().modus = 'patroon'; groep().maatdeel = 5; bewaar(); teken(); zeg('Een nieuw ritme. Begin met een drumstel of kies geluiden.'); }));
                if (g) rl.appendChild(knop('Naam', 'Geef dit ritme een andere naam', () => { const nm = prompt('Naam van dit ritme:', g.naam); if (nm) { g.naam = nm; groepNamen = groepen.map(x => x.naam); bewaar(); teken(); } }));
                bedien.appendChild(rl);

                if (g) {
                    const vl = el('span', 'spveld', '<span title="Elk ritme heeft acht patronen, A tot en met H. Een gevuld vakje heeft een gouden rand">Patroon</span>'); const vk = el('span', 'spijkervakken'); const rits = ritmesVan(g);
                    RITMEVAKJES.forEach(v => vk.appendChild(knop(v, 'Patroon ' + v + (rits[v] && ritmeHeeftIets({ ritme: rits[v] }) ? ', heeft stapjes' : ', leeg'), () => { kiesRitmeVak(g, v); bewaar(); teken(); zeg('Patroon ' + v + '. Maak bijvoorbeeld A voor het gewone ritme en B voor een variatie.'); }, ((g.ritmeVak || 'A') === v ? 'aan' : '') + (rits[v] && ritmeHeeftIets({ ritme: rits[v] }) ? ' vol' : ''))));
                    vl.appendChild(vk); bedien.appendChild(vl);
                    const naar = knop('Naar de tijdlijn ➜', 'Zet dit patroon als clip op het patroonspoor van dit ritme, achter wat er al staat', () => {
                        if (!ritmeHeeftIets(g)) { zeg('Dit patroon is nog leeg. Klik eerst een paar stapjes aan.'); return; }
                        const D = SWT.daw; const maten = ritmeVan(g).maten || 1; let s = D.project.sporen.find(x => x.soort === 'patroon' && x.groep === st.n); if (!s) s = D.nieuwSpoor('patroon', { groep: st.n, naam: g.naam, kleur: g.kleur });
                        const eind = s.clips.reduce((a, c) => Math.max(a, c.start + c.lengte), 0); D.nieuweClip(s.id, { start: eind, lengte: 4 * maten, vak: g.ritmeVak || 'A', naam: g.naam + ' ' + (g.ritmeVak || 'A') });
                        if (SWT.dawHerteken) SWT.dawHerteken(); teken();
                        zeg('Patroon ' + (g.ritmeVak || 'A') + ' staat op de tijdlijn, op het spoor ' + g.naam + ', in maat ' + (eind / 4 + 1) + '. Klik nog eens om het te herhalen. Sluit dit venster om het te zien.');
                    }, 'spijkernaar');
                    bedien.appendChild(naar);
                }

                // het raster
                raster.innerHTML = '';
                if (!g || !gs.length) {
                    const leeg = el('div', 'spleeg', '<p>Nog geen geluiden in dit ritme.</p>');
                    leeg.appendChild(knop('Begin met een drumstel', 'Zet een basdrum, snare, hihat en klap op lege pads en in dit ritme', drumstel, 'spgroot'));
                    leeg.appendChild(knop('Begin met een djembe', 'Zet djembe bas, toon en slap, een dundun en een bel op lege pads en in dit ritme', djembe, 'spgroot'));
                    leeg.appendChild(el('p', '', 'of kies hieronder een ritme (dat zet zijn eigen geluiden klaar), een spoor met een geluid, of een geluid van je pads.'));
                    raster.appendChild(leeg);
                } else {
                    const r = ritmeVan(g); const per = stappenPerMaat(g); const maten = r.maten || 1; const tot = per * maten;
                    const isTel = (k2) => { const t = k2 / per * 4; return Math.abs(t - Math.round(t)) < 1e-6; };
                    const telVan = (k2) => Math.floor(k2 / per * 4 + 1e-6);
                    const kop = el('div', 'spijkerrij spijkertellen'); kop.appendChild(el('span', 'spijkernaam'));
                    const kc = el('div', 'spijkercellen'); kc.style.setProperty('--n', tot);
                    for (let k2 = 0; k2 < tot; k2++) { const t = el('i', isTel(k2) ? (telVan(k2) % 4 === 0 ? 'zwaar' : 'tel') : '', isTel(k2) ? String(telVan(k2) % 4 + 1) : ''); if (isTel(k2)) t.title = 'Tel ' + (telVan(k2) % 4 + 1) + (maten > 1 ? ' van maat ' + (Math.floor(telVan(k2) / 4) + 1) : ''); kc.appendChild(t); }
                    kop.appendChild(kc); kop.appendChild(el('span', 'spweg')); raster.appendChild(kop);
                    gs.forEach(i => {
                        const rij = el('div', 'spijkerrij');
                        const nm = el('button', 'spijkernaam spnaam'); nm.textContent = '🔊 ' + (pads[i].naam || ('pad ' + (i + 1))); nm.title = 'Klik om dit geluid te horen'; nm.onclick = () => { const cx = SWT.host.ctx(); if (cx.state !== 'running') cx.resume(); speel(i); }; rij.appendChild(nm);
                        const rr = ritmeRij(g, i); const cc = el('div', 'spijkercellen'); cc.style.setProperty('--n', tot);
                        rr.forEach((v, k2) => { const b = el('button', 'spijkercel w' + v + ' kw' + (telVan(k2) % 4) + (isTel(k2) ? (telVan(k2) % 4 === 0 ? ' zwaar' : ' tel') : '')); b.dataset.k = k2;
                            b.title = (isTel(k2) ? 'Tel ' + (telVan(k2) % 4 + 1) : 'Tussen de tellen') + '. Klik: aan. Nog een klik: soms (de helft van de keren). Derde klik: uit';
                            b.onclick = () => { rr[k2] = (rr[k2] + 1) % 3; if (rr[k2] === 1) speel(i); b.className = b.className.replace(/w\d/, 'w' + rr[k2]); bewaar(); legUit(k2 / per * 4, rr[k2]); tekenWegwijzerAlleen(); };
                            cc.appendChild(b); });
                        rij.appendChild(cc);
                        rij.appendChild(knop('×', 'Dit geluid uit het ritme halen (het pad blijft bestaan)', () => { pads[i].groep = -1; bewaar(); teken(); }, 'spweg'));
                        raster.appendChild(rij);
                    });
                }

                // onder: geluid toevoegen, sjabloon, maten, fijnheid, ketting
                onder.innerHTML = '';
                // + Spoor: een nieuw geluid uit de catalogus als nieuwe rij (Anne, 11-11-2026: "dat ik sporen kan toevoegen, djembe moet ik ook die geluiden krijgen")
                const sp2 = el('select'); sp2.title = 'Een nieuwe rij met een geluid uit de catalogus: drumstel, djembe, percussie. Het geluid komt op een leeg pad.'; sp2.add(new Option('+ Spoor ...', ''));
                [...new Set(GELUIDEN.map(x => x.groep))].forEach(grp => { const og = document.createElement('optgroup'); og.label = grp; GELUIDEN.filter(x => x.groep === grp).forEach(x => og.appendChild(new Option(x.naam, x.soort))); sp2.appendChild(og); });
                sp2.onchange = async () => { if (sp2.value === '') return; const soort = sp2.value; const cx = SWT.host.ctx(); if (cx.state !== 'running') { try { await cx.resume(); } catch (e) {} } const i = await maakPad(soort); if (i < 0) { zeg('Geen leeg pad meer. Haal een pad leeg en probeer het opnieuw.'); return; } bewaar(); teken(); speel(i); zeg(GELUID[soort].naam + ' staat als nieuw spoor in het ritme. Klik de stapjes aan waar het moet klinken; het kruisje rechts haalt het spoor weer weg.'); };
                onder.appendChild(sp2);
                // ritmes: per genre; een ritme zet de geluiden die het nodig heeft zelf klaar
                const sj = el('select'); sj.add(new Option('Ritme ...', '')); sj.title = 'Een bekend ritme als begin. De geluiden die het ritme nodig heeft (bijvoorbeeld djembe bas, toon en slap) komen er vanzelf bij op lege pads';
                [...new Set(SJABLONEN.map(x => x.groep))].forEach(grp => { const og = document.createElement('optgroup'); og.label = grp; SJABLONEN.forEach((x, i) => { if (x.groep === grp) og.appendChild(new Option(x.naam, i)); }); sj.appendChild(og); });
                sj.onchange = () => { if (sj.value === '') return; zetRitme(SJABLONEN[+sj.value]); };
                onder.appendChild(sj);
                const toe = el('select'); toe.title = 'Zet een geluid van je pads in dit ritme'; toe.add(new Option('+ Geluid van je pads ...', ''));
                pads.forEach((p, i) => { if (p.buffer && (st.n < 0 || p.groep !== st.n)) toe.add(new Option(p.naam || ('pad ' + (i + 1)), i)); });
                if (toe.options.length === 1) { toe.add(new Option('(je pads zijn nog leeg)', '')); toe.disabled = true; }
                toe.onchange = () => { if (toe.value === '') return; const gg = zorgRitme(); const i = +toe.value; pads[i].groep = st.n; ritmeRij(gg, i); bewaar(); teken(); zeg((pads[i].naam || 'Het geluid') + ' staat in het ritme. Klik de stapjes aan waar het moet klinken.'); };
                onder.appendChild(toe);
                if (g && gs.length) {
                    const r = ritmeVan(g);
                    const meer = el('details', 'spmeer'); meer.innerHTML = '<summary title="Lengte, fijnheid van het raster en de ketting van patronen">Meer</summary>'; const mb = el('div', 'spijkerbalk'); meer.appendChild(mb);
                    const sel = (label, opties, waarde, bij, titel) => { const l = el('label', 'spveld', '<span>' + label + '</span>'); const s = el('select'); s.title = titel; opties.forEach(([a, b]) => s.add(new Option(b, a))); s.value = String(waarde); s.onchange = () => bij(s.value); l.appendChild(s); mb.appendChild(l); };
                    const per = stappenPerMaat(g);
                    sel('Lengte', [['1', '1 maat'], ['2', '2 maten'], ['4', '4 maten']], r.maten || 1, v => { r.maten = +v; gs.forEach(i => ritmeRij(g, i)); bewaar(); teken(); }, 'Hoe lang dit patroon is');
                    sel('Raster', [['3', 'kwarten'], ['4', 'achtsten'], ['5', 'zestienden'], ['6', 'triolen']], g.maatdeel, v => { const oudPer = per; g.maatdeel = +v; const nieuwPer = stappenPerMaat(g); gs.forEach(i => { const oud = (r.rijen[i] || []).slice(); r.rijen[i] = []; ritmeRij(g, i); oud.forEach((x, k2) => { if (!x) return; const nk = Math.round(k2 * nieuwPer / oudPer); if (nk < r.rijen[i].length) r.rijen[i][nk] = x; }); }); bewaar(); teken(); }, 'Hoe fijn het raster is. Zestienden: vier knoppen per tel');
                    const kl = el('label', 'spveld', '<span>Ketting</span>'); const ki = el('input'); ki.type = 'text'; ki.value = g.ketting || ''; ki.placeholder = 'A A B A'; ki.title = 'Speel de patronen na elkaar, bijvoorbeeld A A B A. Zet aan om hem te gebruiken'; ki.onchange = () => { g.ketting = ki.value.toUpperCase(); bewaar(); }; kl.appendChild(ki);
                    kl.appendChild(knop(g.kettingAan ? 'aan' : 'uit', 'De ketting aan of uit', () => { g.kettingAan = !g.kettingAan; bewaar(); teken(); }, g.kettingAan ? 'aan' : '')); mb.appendChild(kl);
                    onder.appendChild(meer);
                }
            }
            function tekenWegwijzerAlleen() { const g = groep(); const fase = !g || !geluiden().length ? 1 : (ritmeHeeftIets(g) ? 3 : 2); wegwijzer.querySelectorAll('li').forEach((li, i) => { li.className = i + 1 === fase ? 'nu' : (i + 1 < fase ? 'klaar' : ''); }); }
            function legUit(t, v) {
                if (v === 2) { zeg('Gestreept: dit stapje klinkt soms, de helft van de keren. Zo blijft een ritme levendig. Klik nog een keer om hem uit te zetten.'); return; }
                if (v !== 1) return;
                const heel = Math.abs(t - Math.round(t)) < 1e-6; const telNr = Math.round(t) % 4 + 1;
                if (heel && telNr === 1) zeg('Tel 1: de zwaarste tel van de maat. Hier voelt iedereen het begin.');
                else if (heel && telNr === 3) zeg('Tel 3: de tweede zware tel. Basdrum op 1 en 3 geeft rust.');
                else if (heel) zeg('Tel ' + telNr + ': een lichte tel. Een klap of snare op 2 en 4 heet de backbeat, daar klap je mee.');
                else if (Math.abs((t % 1) - 0.5) < 1e-6) zeg('Precies tussen twee tellen: de "en". Hier zit de hihat vaak, of een syncope die vooruit duwt.');
                else zeg('Een zestiende naast de tel: zo maak je een ritme dat springt (syncope).');
            }
            // de stap die nu klinkt
            let loop = null;
            const kijk = () => {
                const g = groep();
                raster.querySelectorAll('.spijkercel.nu').forEach(x => x.classList.remove('nu'));
                if (g && g.beat && typeof klokNul !== 'undefined' && klokNul && ctx) { const per = stappenPerMaat(g); const stap = slagDuur() * 4 / per; const tot = per * (ritmeVan(g).maten || 1); const k2 = (((Math.floor((ctx.currentTime - klokNul) / stap)) % tot) + tot) % tot; raster.querySelectorAll('.spijkercel[data-k="' + k2 + '"]').forEach(x => x.classList.add('nu')); }
                loop = requestAnimationFrame(kijk);
            };
            loop = requestAnimationFrame(kijk);
            teken();
            zeg(geluiden().length ? 'Klik de stapjes aan waar elk geluid moet klinken en druk op Speel. Elke rij is een geluid, elke knop een zestiende. De vier kleuren zijn de vier tellen van de maat.' : 'Drie stappen: kies geluiden, klik de stapjes aan, zet het patroon op de tijdlijn. Begin met een drumstel.');
            const weg = host.sluitBij('spijker', k, () => { cancelAnimationFrame(loop); if (kastEl && kastOuder) { try { kastOuder.insertBefore(kastEl, kastVolgende && kastVolgende.parentElement === kastOuder ? kastVolgende : null); } catch (e) { kastOuder.appendChild(kastEl); } } });
            return {
                kies(n, vak, clip) { if (n === undefined || !groepen[n]) return; st.n = n; groepen[n].modus = 'patroon'; if (vak && vak !== groepen[n].ritmeVak) kiesRitmeVak(groepen[n], vak); teken(); if (clip) zeg('Je hebt het blokje ' + (clip.naam || groepen[n].naam + ' ' + (vak || 'A')) + ' geopend, op maat ' + (Math.floor(clip.start / 4) + 1) + '. Wat je hier verandert, zie en hoor je meteen in elk blokje met patroon ' + (vak || 'A') + ' van dit ritme. Wil je alleen dit blokje anders, kies dan een leeg patroon (B tot en met H) en zet dat op de tijdlijn.'); },
                drumstel, djembe, zetRitme, maakPad, st, sluit: weg, sjablonen: SJABLONEN, geluiden: GELUIDEN
            };
        }
    });
})();
