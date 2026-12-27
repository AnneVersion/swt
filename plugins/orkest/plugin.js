'use strict';
/* Orkest: alle instrumenten in één plugin, allemaal uit het niets gemaakt met Web Audio.

   Motor en scherm zijn gescheiden (zoals plugins/LEESMIJ.md vraagt):
     SWT.maakOrkestMotor(host, { uitgang })  de klankmotor zonder scherm: noteOn, noteOff, speelOp (op een
                                             tijdstip, sample-nauwkeurig), kies(instrument), buig, cc, allesUit
     de plugin                               het venster: instrumentenlijst, klavier, knoppen, Laat horen, opnemen
   De DAW geeft elk melodiespoor met een Orkest-instrument zijn eigen motor (daw/motor.js), met de klank
   als 'orkest:<id>' (Anne, 11-11-2026: "instrumenten hoor ik maar 1 geluid": op de sporen was er alleen de Stemkast).

   Vijf klankprincipes, en daarbovenop de instrumenten als recepten:
     pluk    geplukte snaar (Karplus-Strong in snaar-processor.js, een AudioWorklet)
     sub     subtractief: golfvormen, adem, filter met envelope, volume-envelope, vibrato, formanten
     fm      twee operatoren met een heldere aanslag die wegsterft
     piano   verstemde golven met een filter dat met de toon meesluit en snel wegsterft, plus een tik
     orgel   additief: boventonen als registers, met een zweving
   Geen samples: alles is nabootsing. */
(function () {
    const I = {};
    const zet = (id, naam, groep, def) => { I[id] = Object.assign({ id, naam, groep }, def); };
    // ---- snaren (pluk): halfwaarde = seconden tot het halve volume (bij 220 Hz), demping = laagdoorlaat, pluk = kleur van de aanslag
    zet('basgitaar', 'Basgitaar', 'Snaren', { type: 'pluk', halfwaarde: 1.4, demping: 900, pluk: 2500, octaaf: -1, uitleg: 'Vier dikke snaren, een octaaf lager dan de gitaar. Warm en rond; speel in het lage register.' });
    zet('gitaar', 'Gitaar (nylon)', 'Snaren', { type: 'pluk', halfwaarde: 0.7, demping: 3200, pluk: 5000, uitleg: 'Een klassieke gitaar met nylon snaren: zacht en houtachtig.' });
    zet('staalgitaar', 'Gitaar (staal)', 'Snaren', { type: 'pluk', halfwaarde: 0.9, demping: 5500, pluk: 9000, uitleg: 'Een western-gitaar met stalen snaren: helderder en met meer sustain.' });
    zet('harp', 'Harp', 'Snaren', { type: 'pluk', halfwaarde: 1.8, demping: 6000, pluk: 7000, uitleg: 'Lange, zingende snaren. Speel arpeggio\'s.' });
    zet('banjo', 'Banjo', 'Snaren', { type: 'pluk', halfwaarde: 0.12, demping: 9000, pluk: 12000, uitleg: 'Kort, fel en twangy: het vel onder de snaren dempt alles snel.' });
    zet('ukelele', 'Ukelele', 'Snaren', { type: 'pluk', halfwaarde: 0.35, demping: 5000, pluk: 8000, octaaf: 1, uitleg: 'Klein en vrolijk, een octaaf hoger dan de gitaar.' });
    zet('klavecimbel', 'Klavecimbel', 'Toetsen', { type: 'pluk', halfwaarde: 0.3, demping: 7000, pluk: 11000, uitleg: 'De snaren worden getokkeld, niet aangeslagen: altijd even hard, altijd scherp.' });
    // ---- toetsen
    zet('piano', 'Piano', 'Toetsen', { type: 'piano', uitleg: 'Een vleugel, nagebootst: hard aanslaan maakt hem helderder, lage noten klinken langer na.' });
    zet('epiano', 'Elektrische piano', 'Toetsen', { type: 'fm', ratio: 1, index: 2.2, indexVal: 0.6, decay: 2.5, tremolo: 0, uitleg: 'Zoals een Rhodes: een zachte belachtige toon met een tik vooraan.' });
    zet('orgel', 'Orgel', 'Toetsen', { type: 'orgel', registers: [1, 0.8, 0.5, 0.4, 0.2, 0.15], uitleg: 'Een elektronisch orgel met registers: de toon staat zolang je de toets houdt.' });
    zet('kerkorgel', 'Kerkorgel', 'Toetsen', { type: 'orgel', registers: [1, 0.3, 0.6, 0.5, 0.35, 0.3, 0.2, 0.15], suboctaaf: 0.6, zweving: 0.4, galm: 0.6, uitleg: 'Vol en plechtig, met een octaaf eronder en veel galm.' });
    zet('accordeon', 'Accordeon', 'Toetsen', { type: 'sub', golven: [['sawtooth', 0, 0.5], ['sawtooth', 9, 0.5], ['square', -9, 0.25]], cutoff: 2400, q: 1, env: [0.03, 0.1, 0.9, 0.12], vib: 0.0, uitleg: 'Twee rieten per toon, een tikje tegen elkaar verstemd: de typische zweving.' });
    zet('celesta', 'Celesta', 'Toetsen', { type: 'fm', ratio: 4, index: 0.6, indexVal: 0.2, decay: 1.6, octaaf: 1, uitleg: 'Metalen plaatjes met hamertjes: zacht en sprookjesachtig.' });
    // ---- blazers (sub, monofoon met glijden)
    zet('trompet', 'Trompet', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 1]], adem: 0.02, cutoff: 1400, keytrack: 0.6, envF: 2.2, q: 2, env: [0.04, 0.12, 0.8, 0.1], vib: 0.3, form: [[1000, 4, 0.5], [2500, 4, 0.3]], uitleg: 'Fel en direct, met de "waa" van een koperblazer in de aanslag.' });
    zet('trombone', 'Trombone', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 1]], adem: 0.02, cutoff: 900, keytrack: 0.6, envF: 2, q: 1.5, env: [0.06, 0.15, 0.8, 0.12], vib: 0.25, octaaf: -1, uitleg: 'Breed en rond koper, een octaaf lager; glijdt van noot naar noot.', glij: 0.08 });
    zet('hoorn', 'Hoorn', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.7], ['triangle', 0, 0.5]], adem: 0.015, cutoff: 700, keytrack: 0.5, envF: 1.6, q: 1, env: [0.08, 0.2, 0.75, 0.2], vib: 0.15, uitleg: 'Zacht en ver, zoals een hoorn in een bos.' });
    zet('tuba', 'Tuba', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.8], ['sine', -12, 0.5]], adem: 0.02, cutoff: 500, keytrack: 0.5, envF: 1.8, q: 1, env: [0.07, 0.15, 0.8, 0.15], vib: 0.1, octaaf: -2, uitleg: 'Het fundament van het koper, twee octaven lager.' });
    zet('sax', 'Saxofoon', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.8], ['square', 0, 0.35]], adem: 0.05, cutoff: 1800, keytrack: 0.5, envF: 1.5, q: 3, env: [0.05, 0.1, 0.85, 0.12], vib: 0.45, form: [[650, 5, 0.6], [1100, 5, 0.5], [2400, 6, 0.3]], uitleg: 'Rietblazer met een menselijke, nasale klank en breed vibrato.', glij: 0.03 });
    zet('klarinet', 'Klarinet', 'Blazers', { type: 'sub', mono: true, golven: [['square', 0, 0.9]], adem: 0.02, cutoff: 1600, keytrack: 0.6, envF: 1.1, q: 1, env: [0.05, 0.1, 0.9, 0.1], vib: 0.15, uitleg: 'Een blokgolf: alleen oneven boventonen, de holle klank van de klarinet.' });
    zet('hobo', 'Hobo', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.6], ['square', 0, 0.4]], adem: 0.02, cutoff: 2200, keytrack: 0.5, envF: 1.2, q: 4, env: [0.04, 0.08, 0.9, 0.1], vib: 0.3, form: [[1400, 8, 0.7]], uitleg: 'Dun en doordringend dubbelriet; het a waarop het orkest stemt.' });
    zet('fagot', 'Fagot', 'Blazers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.7], ['square', 0, 0.3]], adem: 0.025, cutoff: 900, keytrack: 0.5, envF: 1.3, q: 3, env: [0.05, 0.1, 0.9, 0.12], vib: 0.2, octaaf: -1, form: [[500, 6, 0.6]], uitleg: 'De lage, wat brommende broer van de hobo.' });
    zet('fluit', 'Dwarsfluit', 'Blazers', { type: 'sub', mono: true, golven: [['sine', 0, 0.8], ['triangle', 0, 0.3]], adem: 0.12, ademKleur: 3000, cutoff: 4000, keytrack: 0.3, envF: 0.8, q: 0.7, env: [0.06, 0.1, 0.9, 0.12], vib: 0.35, octaaf: 1, uitleg: 'Bijna een zuivere toon met adem erin, een octaaf hoog.' });
    zet('panfluit', 'Panfluit', 'Blazers', { type: 'sub', mono: true, golven: [['sine', 0, 0.7], ['triangle', 0, 0.3]], adem: 0.3, ademKleur: 2000, cutoff: 3000, keytrack: 0.3, envF: 0.7, q: 0.7, env: [0.03, 0.15, 0.7, 0.15], vib: 0.3, octaaf: 1, uitleg: 'Veel adem over de rand van de buizen, met een zachte toon eronder.' });
    // ---- strijkers (sub)
    zet('viool', 'Viool', 'Strijkers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.9], ['sawtooth', 4, 0.3]], adem: 0.01, cutoff: 3200, keytrack: 0.5, envF: 0.6, q: 1.2, env: [0.12, 0.2, 0.85, 0.2], vib: 0.5, vibUit: 0.4, form: [[1000, 3, 0.4], [3000, 3, 0.3]], uitleg: 'De strijkstok zet langzaam aan, het vibrato komt na een moment.', glij: 0.04 });
    zet('altviool', 'Altviool', 'Strijkers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.9], ['sawtooth', 4, 0.3]], adem: 0.01, cutoff: 2400, keytrack: 0.5, envF: 0.6, q: 1.2, env: [0.14, 0.2, 0.85, 0.22], vib: 0.45, vibUit: 0.4, form: [[700, 3, 0.4], [2200, 3, 0.3]], uitleg: 'Iets lager en donkerder dan de viool.', glij: 0.04 });
    zet('cello', 'Cello', 'Strijkers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.9], ['sawtooth', 3, 0.3]], adem: 0.01, cutoff: 1600, keytrack: 0.5, envF: 0.6, q: 1.2, env: [0.15, 0.25, 0.85, 0.25], vib: 0.4, vibUit: 0.4, octaaf: -1, form: [[400, 3, 0.5], [1500, 3, 0.3]], uitleg: 'Warm en zingend in het lage register.', glij: 0.05 });
    zet('contrabas', 'Contrabas', 'Strijkers', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.9], ['sine', -12, 0.4]], adem: 0.01, cutoff: 800, keytrack: 0.5, envF: 0.5, q: 1, env: [0.12, 0.2, 0.85, 0.3], vib: 0.25, vibUit: 0.5, octaaf: -2, uitleg: 'Gestreken contrabas, twee octaven laag. Voor pizzicato: de Basgitaar.' });
    zet('strijkers', 'Strijkers (ensemble)', 'Strijkers', { type: 'sub', golven: [['sawtooth', 0, 0.6], ['sawtooth', 7, 0.5], ['sawtooth', -6, 0.5], ['sawtooth', 12, 0.3]], adem: 0.01, cutoff: 2600, keytrack: 0.4, envF: 0.5, q: 0.8, env: [0.35, 0.3, 0.85, 0.6], vib: 0.3, vibUit: 0.6, galm: 0.45, uitleg: 'Een hele strijkersgroep: breed, langzaam en met veel galm. Speel akkoorden.' });
    // ---- mallets en bellen (fm)
    zet('vibrafoon', 'Vibrafoon', 'Mallets', { type: 'fm', ratio: 4, index: 0.5, indexVal: 0.15, decay: 3, tremolo: 5, uitleg: 'Metalen staven met een motor die het geluid laat wiegen.' });
    zet('marimba', 'Marimba', 'Mallets', { type: 'fm', ratio: 4, index: 1.2, indexVal: 0.1, decay: 0.6, uitleg: 'Houten staven: kort en hol, met een snelle aanslag.' });
    zet('xylofoon', 'Xylofoon', 'Mallets', { type: 'fm', ratio: 3, index: 1.5, indexVal: 0.1, decay: 0.35, octaaf: 1, uitleg: 'Harder en korter dan de marimba, een octaaf hoger.' });
    zet('klokkenspel', 'Klokkenspel', 'Mallets', { type: 'fm', ratio: 5.1, index: 0.9, indexVal: 0.3, decay: 2, octaaf: 2, uitleg: 'Glockenspiel: hoog en glashelder.' });
    zet('buisklokken', 'Buisklokken', 'Mallets', { type: 'fm', ratio: 3.5, index: 2.5, indexVal: 0.5, decay: 5, uitleg: 'Lange metalen buizen, zoals kerkklokken.' });
    // ---- stemmen en synth
    zet('koor', 'Koor (aah)', 'Stemmen', { type: 'sub', golven: [['sawtooth', 0, 0.5], ['sawtooth', 6, 0.5], ['sawtooth', -6, 0.5]], adem: 0.01, cutoff: 3000, keytrack: 0.2, envF: 0.3, q: 0.5, env: [0.3, 0.3, 0.8, 0.5], vib: 0.3, vibUit: 0.7, form: [[700, 8, 1], [1100, 8, 0.7], [2500, 8, 0.35]], formMix: 1, galm: 0.5, uitleg: 'Een koor op "aah": klinkers uit formanten, breed en zacht.' });
    zet('koor_ooh', 'Koor (ooh)', 'Stemmen', { type: 'sub', golven: [['sawtooth', 0, 0.5], ['sawtooth', 6, 0.5], ['sawtooth', -6, 0.5]], adem: 0.01, cutoff: 2000, keytrack: 0.2, envF: 0.3, q: 0.5, env: [0.3, 0.3, 0.8, 0.5], vib: 0.3, vibUit: 0.7, form: [[400, 8, 1], [800, 8, 0.6], [2400, 8, 0.2]], formMix: 1, galm: 0.5, uitleg: 'Hetzelfde koor op "ooh": donkerder.' });
    zet('synthlead', 'Synth lead', 'Stemmen', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.8], ['square', -12, 0.4]], adem: 0, cutoff: 2000, keytrack: 0.4, envF: 3, q: 6, env: [0.01, 0.2, 0.6, 0.1], vib: 0.2, glij: 0.05, uitleg: 'Een zingende synthesizer met een filter dat opent in de aanslag.' });
    zet('synthbas', 'Synth bas', 'Stemmen', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.8], ['square', -12, 0.6]], adem: 0, cutoff: 600, keytrack: 0.3, envF: 4, q: 5, env: [0.005, 0.25, 0.3, 0.1], vib: 0, octaaf: -1, uitleg: 'Een dikke synthbas met een knijpend filter.' });
    zet('synthpad', 'Synth pad', 'Stemmen', { type: 'sub', golven: [['sawtooth', 0, 0.5], ['sawtooth', 8, 0.5], ['square', -8, 0.3]], adem: 0, cutoff: 1500, keytrack: 0.3, envF: 0.8, q: 1, env: [0.45, 0.5, 0.8, 1.2], vib: 0.2, vibUit: 0.8, galm: 0.5, uitleg: 'Een vlak dat langzaam opkomt en langzaam weggaat.' });
    // ---- Caribisch
    zet('steeldrum', 'Steeldrum (Trinidad)', 'Caribisch', { type: 'fm', ratio: 2, index: 1.8, indexVal: 0.25, decay: 1.2, uitleg: 'Een olievat uit Trinidad: zonnig en een beetje vals, met opzet.' });
    zet('steelbas', 'Steelpan bas', 'Caribisch', { type: 'fm', ratio: 2, index: 1.2, indexVal: 0.2, decay: 1.6, octaaf: -1, uitleg: 'De grote bassen van de steelband: zes vaten voor de lage noten.' });
    zet('cuatro', 'Cuatro (Puerto Rico)', 'Caribisch', { type: 'pluk', halfwaarde: 0.6, demping: 6000, pluk: 9500, uitleg: 'Tien snaren in vijf paren: helder en sprankelend, voor snelle loopjes.' });
    zet('tres', 'Tres (Cuba)', 'Caribisch', { type: 'pluk', halfwaarde: 0.7, demping: 5500, pluk: 9000, uitleg: 'Drie dubbele snaren, het geluid van de son: tokkelt de montuno.' });
    zet('marimbula', 'Marimbula (Cuba)', 'Caribisch', { type: 'fm', ratio: 2, index: 0.4, indexVal: 0.1, decay: 1.2, octaaf: -1, uitleg: 'Een grote duimpiano als bas: dof, rond, met een tik.' });
    zet('kalimba', 'Kalimba', 'Caribisch', { type: 'fm', ratio: 3.5, index: 0.5, indexVal: 0.15, decay: 1.4, octaaf: 1, uitleg: 'Duimpiano: metalen tongen, zacht en belachtig.' });
    // ---- Tibet en Japan
    zet('klankschaal', 'Klankschaal (Tibet)', 'Tibet en Japan', { type: 'fm', ratio: 2.76, index: 0.9, indexVal: 0.35, decay: 9, tremolo: 0.7, uitleg: 'Een zingende schaal: boventonen die niet in de reeks passen en langzaam tegen elkaar zweven. Lang laten klinken.' });
    zet('tingsha', 'Tingsha (Tibet)', 'Tibet en Japan', { type: 'fm', ratio: 3.3, index: 1.6, indexVal: 0.45, decay: 4, octaaf: 2, uitleg: 'Twee kleine bekkens die tegen elkaar tikken: hoog, helder, lang.' });
    zet('gong', 'Gong', 'Tibet en Japan', { type: 'fm', ratio: 1.41, index: 2.5, indexVal: 0.6, decay: 8, octaaf: -1, uitleg: 'Een grote tam-tam: donker, bloeit na de slag nog op.' });
    zet('dungchen', 'Dungchen (Tibet)', 'Tibet en Japan', { type: 'sub', mono: true, golven: [['sawtooth', 0, 0.8], ['sine', -12, 0.6]], adem: 0.03, cutoff: 420, keytrack: 0.3, envF: 1.3, q: 1, env: [0.6, 0.4, 0.9, 0.6], vib: 0.1, vibUit: 1, octaaf: -2, glij: 0.15, uitleg: 'De lange hoorn van de kloosters: een octaaf of twee onder alles, komt langzaam op en glijdt.' });
    zet('shakuhachi', 'Shakuhachi (Japan)', 'Tibet en Japan', { type: 'sub', mono: true, golven: [['sine', 0, 0.7], ['triangle', 0, 0.25]], adem: 0.25, ademKleur: 2500, cutoff: 3500, keytrack: 0.3, envF: 0.6, q: 0.7, env: [0.12, 0.2, 0.85, 0.22], vib: 0.4, vibUit: 0.6, glij: 0.08, octaaf: 1, uitleg: 'Bamboefluit met veel adem, buigt in de noten en zet langzaam aan.' });
    zet('koto', 'Koto (Japan)', 'Tibet en Japan', { type: 'pluk', halfwaarde: 1.1, demping: 5000, pluk: 9000, uitleg: 'Dertien zijden snaren over een lange klankkast: helder en zingend.' });
    zet('shamisen', 'Shamisen (Japan)', 'Tibet en Japan', { type: 'pluk', halfwaarde: 0.35, demping: 7000, pluk: 12000, uitleg: 'Drie snaren, met een groot plectrum aangeslagen: kort, scherp, met een snerp.' });
    zet('biwa', 'Biwa (Japan)', 'Tibet en Japan', { type: 'pluk', halfwaarde: 0.5, demping: 3500, pluk: 8000, octaaf: -1, uitleg: 'Een peervormige luit, laag en kort, voor verhalen en strijd.' });

    const GROEPEN = ['Snaren', 'Toetsen', 'Blazers', 'Strijkers', 'Mallets', 'Stemmen', 'Caribisch', 'Tibet en Japan'];
    const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
    SWT.orkestInstrumenten = I; SWT.orkestGroepen = GROEPEN;

    // één gedeelde worklet-lading per AudioContext
    const snaarKlaar = new WeakMap();
    function laadSnaar(c) { if (snaarKlaar.has(c)) return; snaarKlaar.set(c, false); c.audioWorklet.addModule('plugins/orkest/snaar-processor.js').then(() => snaarKlaar.set(c, true)).catch(e => console.warn('snaar-processor', e)); }

    // ------------------------------------------------------------ de motor
    function motor(host, opties) {
        const c = host.ctx(); laadSnaar(c);
        const st = Object.assign({ instrument: 'piano', volume: 0.7, helder: 1, aanslag: 1, uitklinken: 1, vibrato: 1, galm: 0.3, octaaf: 0 }, (opties && opties.st) || {});
        const uit = c.createGain(); uit.gain.value = st.volume; const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
        uit.connect(comp); comp.connect((opties && opties.uitgang) || host.uitgang());
        const galm = host.galm(2.2); const galmG = c.createGain(); galmG.gain.value = st.galm; uit.connect(galmG); galmG.connect(galm); galm.connect(comp);
        const ruisBuf = (() => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
        const def = () => I[st.instrument] || I.piano;
        const stemmen = new Map(); const vast = []; let monoStem = null; const gepland = new Set();
        const naT = (t) => Math.max(0, t - c.currentTime);   // seconden tot een tijdstip, voor opruimtimers

        function pluk(d, f, vel, nu) {
            const amp = c.createGain(); amp.gain.value = 1.3 * (0.4 + vel * 0.6);
            const toon = c.createBiquadFilter(); toon.type = 'lowpass'; toon.Q.value = 0.5; toon.frequency.value = Math.min(18000, d.demping * 2.5 * st.helder * (0.6 + vel * 0.6));
            toon.connect(amp); amp.connect(uit);
            if (!snaarKlaar.get(c)) {   // vervanger zolang de worklet niet geladen is: een driehoek die snel wegsterft
                const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(0.6, nu); g.gain.setTargetAtTime(0.0001, nu + 0.01, d.halfwaarde * 0.5); o.connect(g); g.connect(toon); o.start(nu); o.stop(nu + d.halfwaarde * 4 + 0.5);
                return { stop(t) { amp.gain.setTargetAtTime(0, t, 0.08 * st.uitklinken); }, tune(nf) { o.frequency.setTargetAtTime(nf, c.currentTime, 0.01); } };
            }
            const w = new AudioWorkletNode(c, 'snaar-processor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
            const halve = d.halfwaarde * st.uitklinken * Math.pow(220 / f, 0.5);
            w.parameters.get('freq').value = f;
            w.parameters.get('verval').value = Math.min(0.99995, Math.pow(0.5, 1 / (f * halve)));
            w.parameters.get('demping').value = Math.max(0.05, Math.min(1, 1 - (d.demping * st.helder) / 14000));
            const start = () => w.port.postMessage({ pluk: true, freq: f, kleur: Math.min(1, d.pluk / 14000 * (0.5 + vel * 0.7)), sterkte: 0.8 });
            const wacht = naT(nu); if (wacht < 0.005) start(); else setTimeout(start, wacht * 1000 - 2);
            w.connect(toon);
            const weg = () => { try { w.port.postMessage({ stop: true }); w.disconnect(); toon.disconnect(); amp.disconnect(); } catch (e) {} };
            setTimeout(weg, (naT(nu) + halve * 10 + 1) * 1000);
            return { stop(t) { amp.gain.setTargetAtTime(0, t, 0.1 * st.uitklinken); setTimeout(weg, (naT(t) + 1.2 * st.uitklinken) * 1000); }, tune(nf) { w.parameters.get('freq').setValueAtTime(nf, c.currentTime); } };
        }
        function sub(d, f, vel, nu) {
            const [a, dc, s, r] = d.env;
            const inn = c.createGain(); const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = d.q || 1;
            const basis = d.cutoff * st.helder * Math.pow(f / 261.6, d.keytrack || 0) * (0.6 + vel * 0.6);
            filt.frequency.setValueAtTime(Math.min(18000, basis * (d.envF || 1) * 1.5), nu); filt.frequency.setTargetAtTime(Math.min(18000, basis), nu + 0.01, Math.max(0.03, a * 1.5));
            const amp = c.createGain(); amp.gain.value = 0.0001; amp.gain.setValueAtTime(0.0001, nu); amp.gain.exponentialRampToValueAtTime(0.35 * (0.4 + vel * 0.6), nu + Math.max(0.004, a * st.aanslag)); amp.gain.setTargetAtTime(0.35 * (0.4 + vel * 0.6) * s, nu + a * st.aanslag, dc);
            inn.connect(filt);
            let formUit = filt;
            if (d.form) { const som = c.createGain(); const droog = c.createGain(); droog.gain.value = d.formMix ? 0.25 : 0.6; filt.connect(droog); droog.connect(som); d.form.forEach(([ff, q, g]) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; const bg = c.createGain(); bg.gain.value = g * 1.6; filt.connect(b); b.connect(bg); bg.connect(som); }); formUit = som; }
            formUit.connect(amp); amp.connect(uit);
            const oscs = []; const vib = c.createOscillator(); vib.frequency.value = 5.3 + Math.random() * 0.6; const vibG = c.createGain();
            const diepte = f * 0.006 * (d.vib || 0) * st.vibrato; vibG.gain.setValueAtTime(0, nu); vibG.gain.setTargetAtTime(diepte, nu + (d.vibUit || 0.15), 0.25); vib.connect(vibG); vib.start(nu);
            d.golven.forEach(([type, cents, g]) => { const o = c.createOscillator(); o.type = type; o.detune.value = cents; o.frequency.value = f; const og = c.createGain(); og.gain.value = g; o.connect(og); og.connect(inn); vibG.connect(o.frequency); o.start(nu); oscs.push(o); });
            if (d.adem) { const n = c.createBufferSource(); n.buffer = ruisBuf; n.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = d.ademKleur || f * 2; nf.Q.value = 0.8; const ng = c.createGain(); ng.gain.value = d.adem * 2; n.connect(nf); nf.connect(ng); ng.connect(inn); n.start(nu); oscs.push(n); }
            return { stop(t) { amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, r * st.uitklinken / 3); const w = (naT(t) + r * st.uitklinken + 0.3) * 1000; setTimeout(() => { oscs.forEach(o => { try { o.stop(); } catch (e) {} }); try { vib.stop(); amp.disconnect(); } catch (e) {} }, w); }, tune(nf) { oscs.forEach(o => { if (o.frequency && o.detune) o.frequency.setTargetAtTime(nf, c.currentTime, d.glij || 0.02); }); vibG.gain.setTargetAtTime(nf * 0.006 * (d.vib || 0) * st.vibrato, c.currentTime, 0.1); } };
        }
        function fm(d, f, vel, nu) {
            const dec = d.decay * (220 / f) ** 0.4 * st.uitklinken;
            const car = c.createOscillator(); car.frequency.value = f; const mod = c.createOscillator(); mod.frequency.value = f * d.ratio;
            const mg = c.createGain(); const piek = f * d.index * st.helder * (0.5 + vel * 0.8); mg.gain.setValueAtTime(piek, nu); mg.gain.setTargetAtTime(f * d.indexVal * st.helder, nu + 0.01, dec * 0.25);
            mod.connect(mg); mg.connect(car.frequency);
            const amp = c.createGain(); amp.gain.value = 0.0001; amp.gain.setValueAtTime(0.0001, nu); amp.gain.exponentialRampToValueAtTime(0.5 * (0.3 + vel * 0.7), nu + 0.004 * st.aanslag + 0.002); amp.gain.setTargetAtTime(0.0001, nu + 0.01, dec / 4);
            let trem = null; if (d.tremolo) { trem = c.createOscillator(); trem.frequency.value = d.tremolo; const tg = c.createGain(); tg.gain.value = 0.35; const basisG = c.createGain(); basisG.gain.value = 0.65; car.connect(basisG); basisG.connect(amp); const tm = c.createGain(); tm.gain.value = 0; car.connect(tm); tm.connect(amp); trem.connect(tg); tg.connect(tm.gain); trem.start(nu); } else car.connect(amp);
            amp.connect(uit); car.start(nu); mod.start(nu);
            const einde = nu + dec * 1.5 + 0.5; car.stop(einde); mod.stop(einde); if (trem) trem.stop(einde);
            return { stop(t) { amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, Math.min(0.3, dec / 6) * st.uitklinken); }, tune(nf) { car.frequency.setTargetAtTime(nf, c.currentTime, 0.02); mod.frequency.setTargetAtTime(nf * d.ratio, c.currentTime, 0.02); } };
        }
        function piano(d, f, vel, nu) {
            const lang = 5 * (220 / f) ** 0.6 * st.uitklinken;
            const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 0.5; const helder = (900 + vel * 3500) * st.helder * (f / 261.6) ** 0.5;
            filt.frequency.setValueAtTime(Math.min(16000, helder * 2.5), nu); filt.frequency.setTargetAtTime(Math.min(16000, helder * 0.8), nu + 0.005, lang * 0.3);
            const amp = c.createGain(); amp.gain.value = 0.0001; amp.gain.setValueAtTime(0.0001, nu); amp.gain.exponentialRampToValueAtTime(0.45 * (0.3 + vel * 0.7), nu + 0.004); amp.gain.setTargetAtTime(0.0001, nu + 0.01, lang / 3);
            filt.connect(amp); amp.connect(uit);
            const oscs = [['triangle', -3, 0.7], ['sawtooth', 0, 0.35], ['triangle', 3, 0.7], ['sine', 1200, 0.25]].map(([type, cents, g]) => { const o = c.createOscillator(); o.type = type; o.detune.value = cents; o.frequency.value = f; const og = c.createGain(); og.gain.value = g; o.connect(og); og.connect(filt); o.start(nu); return o; });
            const tik = c.createBufferSource(); tik.buffer = ruisBuf; const tf = c.createBiquadFilter(); tf.type = 'highpass'; tf.frequency.value = 2500; const tgain = c.createGain(); tgain.gain.setValueAtTime(0.25 * vel, nu); tgain.gain.exponentialRampToValueAtTime(0.0001, nu + 0.02); tik.connect(tf); tf.connect(tgain); tgain.connect(uit); tik.start(nu); tik.stop(nu + 0.03);
            const einde = nu + lang * 1.5 + 0.5; oscs.forEach(o => o.stop(einde));
            return { stop(t) { amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, 0.12 * st.uitklinken); }, tune(nf) { oscs.forEach(o => o.frequency.setTargetAtTime(nf, c.currentTime, 0.01)); } };
        }
        function orgel(d, f, vel, nu) {
            const amp = c.createGain(); amp.gain.value = 0.0001; amp.gain.setValueAtTime(0.0001, nu); amp.gain.exponentialRampToValueAtTime(0.22 * (0.6 + vel * 0.4), nu + 0.012 * st.aanslag); amp.connect(uit);
            const oscs = []; const harm = [1, 2, 3, 4, 6, 8, 10, 12];
            d.registers.forEach((g, i) => { if (!g) return; [0, d.zweving ? d.zweving * 3 : 0].forEach((cents, k) => { if (k === 1 && !d.zweving) return; const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * harm[i]; o.detune.value = cents; const og = c.createGain(); og.gain.value = g * (k ? 0.5 : 1) / (1 + i * 0.3); o.connect(og); og.connect(amp); o.start(nu); oscs.push(o); }); });
            if (d.suboctaaf) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f / 2; const og = c.createGain(); og.gain.value = d.suboctaaf; o.connect(og); og.connect(amp); o.start(nu); oscs.push(o); }
            return { stop(t) { amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, 0.02 * st.uitklinken); setTimeout(() => { oscs.forEach(o => { try { o.stop(); } catch (e) {} }); try { amp.disconnect(); } catch (e) {} }, (naT(t) + 0.4 * st.uitklinken) * 1000); }, tune(nf) { oscs.forEach((o) => o.frequency.setTargetAtTime(nf * (o.frequency.value / f), c.currentTime, 0.01)); } };
        }
        const MAAK = { pluk, sub, fm, piano, orgel };
        const freq = (n, d) => mtof(n + 12 * ((d.octaaf || 0) + st.octaaf));

        function noteOn(n, kracht, t) {
            const d = def(); const f = freq(n, d); const vel = kracht === undefined ? 0.8 : kracht; const nu = t === undefined ? c.currentTime : t;
            if (c.state !== 'running') c.resume();
            if (d.mono) {
                vast.push(n);
                if (monoStem && monoStem.d === d) { monoStem.stem.tune(f); monoStem.n = n; return; }
                if (monoStem) monoStem.stem.stop(nu);
                monoStem = { d, n, stem: MAAK[d.type](d, f, vel, nu) }; return;
            }
            if (stemmen.has(n)) stemmen.get(n).stop(nu);
            stemmen.set(n, MAAK[d.type](d, f, vel, nu));
            if (stemmen.size > 24) { const eerste = stemmen.keys().next().value; stemmen.get(eerste).stop(nu); stemmen.delete(eerste); }
        }
        function noteOff(n, t) {
            const nu = t === undefined ? c.currentTime : t;
            const i = vast.lastIndexOf(n); if (i >= 0) vast.splice(i, 1);
            if (monoStem && monoStem.n === n) { if (vast.length) { const vorige = vast[vast.length - 1]; monoStem.n = vorige; monoStem.stem.tune(freq(vorige, monoStem.d)); } else { monoStem.stem.stop(nu); monoStem = null; } }
            const s = stemmen.get(n); if (s) { s.stop(nu); stemmen.delete(n); }
        }
        // een noot op een tijdstip, voor de tijdlijn: eigen stem, los van het klavier (ook bij eenstemmige instrumenten)
        function speelOp(n, kracht, t, duur) {
            const d = def(); const stem = MAAK[d.type](d, freq(n, d), kracht === undefined ? 0.8 : kracht, t);
            stem.stop(t + Math.max(0.03, duur || 0.3));
            gepland.add(stem); setTimeout(() => gepland.delete(stem), (naT(t) + Math.max(0.03, duur || 0.3)) * 1000 + 100);   // 27-12-2026: allesUit moet ook deze noten kunnen stoppen
        }
        function allesUit() { const t = c.currentTime; stemmen.forEach(s => s.stop(t)); stemmen.clear(); if (monoStem) { monoStem.stem.stop(t); monoStem = null; } vast.length = 0; gepland.forEach(s => s.stop(t)); gepland.clear(); }
        function buig(b) { const d = def(); const fac = Math.pow(2, b * 2 / 12); if (monoStem) monoStem.stem.tune(freq(monoStem.n, d) * fac); stemmen.forEach((s, n) => s.tune(freq(n, d) * fac)); }
        function cc(nr, w) { if (nr === 1) st.vibrato = w / 127 * 2; else if (nr === 74) st.helder = 0.3 + w / 127 * 2.2; else if (nr === 7) { st.volume = w / 127; uit.gain.setTargetAtTime(st.volume, c.currentTime, 0.02); } }
        function kies(id) { if (I[id]) { allesUit(); st.instrument = id; } }
        function zetVolume(v) { st.volume = v; uit.gain.setTargetAtTime(v, c.currentTime, 0.02); }
        function zetGalm(v) { st.galm = v; galmG.gain.setTargetAtTime(v, c.currentTime, 0.05); }
        function vernietig() { allesUit(); setTimeout(() => { try { comp.disconnect(); galm.disconnect(); } catch (e) {} }, 3000); }
        const zetUitgang = (node) => { try { comp.disconnect(); } catch (e) {} comp.connect(node || (opties && opties.uitgang) || host.uitgang()); };
        return { c, st, I, def, noteOn, noteOff, speelOp, allesUit, buig, cc, kies, zetVolume, zetGalm, vernietig, uit: comp, zetUitgang, aantal: () => stemmen.size + vast.length };
    }
    SWT.maakOrkestMotor = motor;

    // ------------------------------------------------------------ de plugin (het scherm)
    SWT.registreer({
        id: 'orkest', naam: 'Orkest', knop: 'Orkest', groep: 'Instrumenten',
        uitleg: 'Alle instrumenten in één plugin: basgitaar, gitaar, harp, piano, orgel, trompet, sax, klarinet, fluit, viool, cello, vibrafoon, koor, steeldrum, koto, klankschaal en meer, allemaal nagebootst. Bespeel ze met het klavier, een midi-keyboard of de OpenTheremin',
        open(host) {
            let bewaard = {}; try { bewaard = JSON.parse(localStorage.getItem('swt-orkest') || '{}'); } catch (e) {}
            const m = motor(host, { st: bewaard }); const st = m.st; const c = m.c;
            if (!I[st.instrument]) st.instrument = 'piano';
            const bewaar = () => { try { localStorage.setItem('swt-orkest', JSON.stringify(st)); } catch (e) {} };

            const k = host.kast({ id: 'orkest', model: 'Orkest', naar: 'Alle instrumenten, nagebootst met oscillatoren, ruis en filters; bespeel ze met het klavier, midi of de OpenTheremin', breedte: 1120 });
            const rooster = document.createElement('div'); rooster.className = 'cianirooster swtrooster orkrooster'; k.plaat.appendChild(rooster);
            const im = host.module(rooster, { id: 'instr', nr: '1', naam: 'Instrument', uitleg: 'Kies een instrument. Blazers, strijkers en de synth lead zijn eenstemmig en glijden van noot naar noot; de rest is meerstemmig. Op een melodiespoor kies je hetzelfde instrument bij het spoor.' });
            const lijst = document.createElement('div'); lijst.className = 'orklijst'; im.appendChild(lijst);
            const uitlegEl = document.createElement('p'); uitlegEl.className = 'swtstatus'; im.appendChild(uitlegEl);
            const rh = host.rij(im); const hoor = document.createElement('button'); hoor.className = 'mini'; hoor.textContent = '▶ Laat horen'; hoor.title = 'Speelt een kort loopje met dit instrument'; rh.appendChild(hoor);
            const km = host.module(rooster, { id: 'klavier', nr: '2', naam: 'Klavier', breed: true, uitleg: 'Klik of sleep over de toetsen, of speel op de letters van je toetsenbord (onderste rij z s x d c v g b h n j m vanaf C3, bovenste rij q 2 w 3 e r 5 t 6 y 7 u vanaf C4, dezelfde letters als de synth). Een midi-keyboard speelt mee als de bestemming in Midi op Orkest of automatisch staat.' });
            const klavier = document.createElement('div'); klavier.className = 'swtklavier orkklavier'; km.appendChild(klavier);
            const rk = host.rij(km);
            host.keuze(rk, [['-2', '2 octaven lager'], ['-1', '1 octaaf lager'], ['0', 'gewoon'], ['1', '1 octaaf hoger'], ['2', '2 octaven hoger']], String(st.octaaf), v => { st.octaaf = +v; bewaar(); }, 'Het hele instrument omhoog of omlaag');
            const stil = document.createElement('button'); stil.className = 'mini'; stil.textContent = 'Alles stil'; stil.onclick = () => m.allesUit(); rk.appendChild(stil);
            const kn = host.module(rooster, { id: 'knoppen', nr: '3', naam: 'Knoppen', uitleg: 'Helderheid opent het filter, Aanslag en Uitklinken rekken de envelope, Vibrato de trilling, Galm de ruimte.' });
            const r3 = host.rij(kn);
            host.knopje(r3, 'Volume', 0, 1, 0.01, st.volume, v => { m.zetVolume(v); bewaar(); });
            host.knopje(r3, 'Helderheid', 0.3, 2.5, 0.01, st.helder, v => { st.helder = v; bewaar(); });
            host.knopje(r3, 'Aanslag', 0.2, 4, 0.01, st.aanslag, v => { st.aanslag = v; bewaar(); });
            host.knopje(r3, 'Uitklinken', 0.2, 4, 0.01, st.uitklinken, v => { st.uitklinken = v; bewaar(); });
            host.knopje(r3, 'Vibrato', 0, 2.5, 0.01, st.vibrato, v => { st.vibrato = v; bewaar(); });
            host.knopje(r3, 'Galm', 0, 1, 0.01, st.galm, v => { m.zetGalm(v); bewaar(); });
            const om = host.module(rooster, { id: 'opnemen', nr: '4', naam: 'Klinkt via en opnemen', breed: true, uitleg: 'Rechtstreeks, of door een spoor van de DAW: dan werken de inserts, galm, echo, pan en volume van dat spoor op wat je speelt, zoals in Logic.' });
            // Klinkt via: een spoor kiezen; het spoor krijgt dit instrument en staat gekozen in de inspecteur (daar staan de inserts)
            const rv = host.rij(om); const viaLab = document.createElement('b'); viaLab.className = 'swtklein'; viaLab.textContent = 'Klinkt via'; rv.appendChild(viaLab);
            const via = document.createElement('select'); via.title = 'Rechtstreeks naar de uitgang, of door een spoor (met zijn inserts en effecten)'; rv.appendChild(via);
            const viaInfo = document.createElement('span'); viaInfo.className = 'swtklein'; rv.appendChild(viaInfo);
            const vulVia = () => {
                const D = SWT.daw; via.innerHTML = ''; via.add(new Option('Rechtstreeks naar de uitgang', ''));
                if (D) { D.project.sporen.forEach(sp => via.add(new Option('Spoor: ' + sp.naam, sp.id))); via.add(new Option('+ Nieuw spoor voor dit instrument', 'nieuw')); }
                via.value = (st.via && D && D.project.sporen.some(x => x.id === st.via)) ? st.via : '';
            };
            SWT._orkestViaVolgt = (inst) => { const D = SWT.daw; if (!st.via || !D) return; const sp = D.spoor(st.via); if (sp && sp.soort === 'noten') D.zetSpoor(sp.id, { instrument: 'orkest:' + inst }); };   // spoor volgt het instrument
            const zetVia = (id) => {
                const D = SWT.daw; if (!D || !id) { st.via = null; m.zetUitgang(null); viaInfo.textContent = 'Effecten op dit geluid: zet ze in de mixer op de strook Uitgang, of kies hier een spoor.'; bewaar(); return; }
                const sp = D.spoor(id); if (!sp) return zetVia(null);
                st.via = id; m.zetUitgang(D.bus(sp).inn);
                if (sp.soort === 'noten') D.zetSpoor(sp.id, { instrument: 'orkest:' + st.instrument });
                if (SWT.dawPaneel && SWT.dawPaneel.kiesSpoor) SWT.dawPaneel.kiesSpoor(sp.id);
                viaInfo.textContent = 'Je speelt door het spoor ' + sp.naam + ': zijn inserts (mixer of inspecteur) werken op wat je speelt.'; bewaar();
            };
            via.onchange = () => { const D = SWT.daw; if (via.value === 'nieuw' && D) { const sp = D.nieuwSpoor('noten', { naam: m.def().naam, instrument: 'orkest:' + st.instrument }); vulVia(); via.value = sp.id; } zetVia(via.value || null); };
            vulVia(); setTimeout(() => { vulVia(); zetVia(via.value || null); }, 0);
            const viaLuister = SWT.daw ? SWT.daw.luister((wat) => { if (wat === 'sporen' || wat === 'project') { vulVia(); if (st.via && !SWT.daw.project.sporen.some(x => x.id === st.via)) zetVia(null); else if (st.via) m.zetUitgang(SWT.daw.bus(SWT.daw.spoor(st.via)).inn); } }) : null;
            // computertoetsen: dezelfde letters als de synth van de studio (onderste rij vanaf C3, bovenste vanaf C4)
            const toetsNoot = (key) => { if (typeof nootVoorToets === 'function') return nootVoorToets(key); return -1; };
            const toetsIn = new Set();
            const kd = (e) => {
                if (!SWT.open.orkest || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
                if (['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement || {}).tagName)) return;
                const open = [...document.querySelectorAll('.synthmodal')].filter(x => x.id !== 'fxModal' && x.style.display !== 'none'); if (open[open.length - 1] !== k.modal) return;
                const n = toetsNoot(e.key.toLowerCase()); if (n < 0) return;
                e.preventDefault(); e.stopPropagation(); toetsIn.add(e.key.toLowerCase()); m.noteOn(n, 0.8); if (toetsen[n]) toetsen[n].classList.add('in');
            };
            const ku = (e) => { const key = e.key.toLowerCase(); if (!toetsIn.has(key)) return; toetsIn.delete(key); const n = toetsNoot(key); if (n >= 0) { m.noteOff(n); if (toetsen[n]) toetsen[n].classList.remove('in'); } };
            document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);
            const r4 = host.rij(om); let opname = null;
            const op = document.createElement('button'); op.className = 'mini'; op.textContent = '● Opnemen naar pad'; r4.appendChild(op); const opInfo = document.createElement('span'); opInfo.className = 'swtklein'; r4.appendChild(opInfo);
            op.onclick = () => {
                if (opname) { const o = opname; opname = null; o.proc.disconnect(); o.stil.disconnect(); try { m.uit.disconnect(o.proc); } catch (e) {} op.textContent = '● Opnemen naar pad'; op.classList.remove('aan'); const n = o.L.reduce((a, x) => a + x.length, 0); if (n < 2000) { opInfo.textContent = 'Te kort.'; return; } const b = c.createBuffer(2, n, c.sampleRate); let q = 0; o.L.forEach((x, i) => { b.copyToChannel(x, 0, q); b.copyToChannel(o.R[i], 1, q); q += x.length; }); const j = host.naarPad(b, m.def().naam, null); opInfo.textContent = 'Staat op pad ' + (j + 1) + '.'; return; }
                const proc = c.createScriptProcessor(4096, 2, 2); const L = [], R = []; proc.onaudioprocess = e => { if (opname) { L.push(new Float32Array(e.inputBuffer.getChannelData(0))); R.push(new Float32Array(e.inputBuffer.getChannelData(1))); } };
                const stilG = c.createGain(); stilG.gain.value = 0; m.uit.connect(proc); proc.connect(stilG); stilG.connect(c.destination); opname = { proc, stil: stilG, L, R }; op.textContent = '■ Stop, naar pad'; op.classList.add('aan'); opInfo.textContent = 'Opnemen. Speel; klik nog eens om te stoppen.';
            };
            const voet = document.createElement('div'); voet.className = 'plaatvoet'; voet.innerHTML = '<span class="uitleg">Alles is nabootsing met oscillatoren, ruis en filters; geen opnames van echte instrumenten. Op de tijdlijn kies je bij een melodiespoor hetzelfde instrument, dan speelt dat spoor met het Orkest.</span>'; k.plaat.appendChild(voet);

            // Laat horen: een kort loopje, sample-nauwkeurig gepland
            let demoTimers = [];
            const laatHoren = () => {
                demoTimers.forEach(clearTimeout); demoTimers = []; m.allesUit(); if (c.state !== 'running') c.resume();
                const d = m.def(); const tel = 60 / host.bpm() * 0.5; const t0 = c.currentTime + 0.05;
                const frase = d.type === 'pluk' || d.type === 'piano' || d.type === 'fm' || d.type === 'orgel'
                    ? [[60, 0, 1], [64, 1, 1], [67, 2, 1], [72, 3, 2], [67, 5, 1], [64, 6, 1], [60, 7, 3], [55, 7, 3], [52, 7, 3]]
                    : [[62, 0, 2], [65, 2, 1], [69, 3, 3], [67, 6, 1], [65, 7, 1], [62, 8, 4]];
                frase.forEach(([n, start, duur]) => { m.speelOp(n, 0.75, t0 + start * tel, duur * tel - 0.03); demoTimers.push(setTimeout(() => { if (toetsen[n]) toetsen[n].classList.add('in'); }, start * tel * 1000 + 50)); demoTimers.push(setTimeout(() => { if (toetsen[n]) toetsen[n].classList.remove('in'); }, (start + duur) * tel * 1000 + 20)); });
            };
            hoor.onclick = laatHoren;

            function tekenLijst() {
                lijst.innerHTML = '';
                GROEPEN.forEach(gr => { const h = document.createElement('div'); h.className = 'orkgroep'; h.textContent = gr; lijst.appendChild(h);
                    Object.values(I).filter(x => x.groep === gr).forEach(x => { const b = document.createElement('button'); b.className = 'orkknop' + (x.id === st.instrument ? ' aan' : ''); b.textContent = x.naam; b.title = x.uitleg; b.onclick = () => { m.kies(x.id); bewaar(); tekenLijst(); if (SWT._orkestViaVolgt) SWT._orkestViaVolgt(x.id); }; lijst.appendChild(b); }); });
                uitlegEl.textContent = m.def().naam + ': ' + m.def().uitleg;
            }
            const LAAG = 48, HOOG = 72; const toetsen = {}; let muis = null;
            for (let n = LAAG; n <= HOOG; n++) { const zwart = [1, 3, 6, 8, 10].includes(n % 12); const t = document.createElement('div'); t.className = 'swttoets' + (zwart ? ' zwart' : ''); t.dataset.noot = n; if (n % 12 === 0) { const s = document.createElement('span'); s.textContent = host.nootNaam(n); t.appendChild(s); } klavier.appendChild(t); toetsen[n] = t; }
            const muisAan = n => { muis = n; m.noteOn(n, 0.8); toetsen[n].classList.add('in'); };
            const muisUit = () => { if (muis === null) return; m.noteOff(muis); toetsen[muis].classList.remove('in'); muis = null; };
            klavier.addEventListener('pointerdown', e => { const t = e.target.closest('.swttoets'); if (!t) return; klavier.setPointerCapture(e.pointerId); muisAan(+t.dataset.noot); });
            klavier.addEventListener('pointermove', e => { if (muis === null) return; const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest('.swttoets'); if (t && +t.dataset.noot !== muis) { muisUit(); muisAan(+t.dataset.noot); } });
            klavier.addEventListener('pointerup', muisUit); klavier.addEventListener('pointercancel', muisUit);
            tekenLijst();

            const weg = host.sluitBij('orkest', k, () => { demoTimers.forEach(clearTimeout); if (opname) op.onclick(); document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true); if (viaLuister) viaLuister(); m.vernietig(); });
            return {
                noteOn(n, kracht) { m.noteOn(n, kracht); if (toetsen[n]) toetsen[n].classList.add('in'); }, noteOff(n) { m.noteOff(n); if (toetsen[n]) toetsen[n].classList.remove('in'); },
                allesUit: () => m.allesUit(), buig: (b) => m.buig(b), cc: (nr, w) => m.cc(nr, w), speelOp: (n, kr, t, d) => m.speelOp(n, kr, t, d),
                kies(id) { m.kies(id); bewaar(); tekenLijst(); }, laatHoren, motor: m, instrumenten: I, st, uit: m.uit, sluit: weg, klinkt: () => (m.aantal() ? ['Orkest: ' + m.def().naam] : []), stil: () => m.allesUit()
            };
        }
    });
})();
