'use strict';
/* Muziektheorie voor de studio: toonladders, toonsoort raden, akkoorden herkennen,
   trappen (I, IV, V) en korte uitleg in gewone taal.

   Geen scherm, geen geluid: alleen rekenwerk. Daardoor kan het later ook in een
   plugin buiten de browser. De DAW, de Spijker-sequencer en de pianorol laten
   deze uitleg zien op het moment dat het ertoe doet, zodat je de theorie leert
   terwijl je speelt. */
(function () {
    const NAMEN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const LADDERS = {
        majeur: { iv: [0, 2, 4, 5, 7, 9, 11], naam: 'majeur', uitleg: 'Vrolijk en open. De bekendste toonladder: do re mi fa sol la si do.' },
        mineur: { iv: [0, 2, 3, 5, 7, 8, 10], naam: 'mineur', uitleg: 'Weemoedig en donker. Het verschil met majeur zit vooral in de kleine terts: drie halve tonen boven de grondtoon in plaats van vier.' },
        dorisch: { iv: [0, 2, 3, 5, 7, 9, 10], naam: 'dorisch', uitleg: 'Mineur met een lichte zesde toon. Veel gebruikt in funk, soul en folk.' },
        mixolydisch: { iv: [0, 2, 4, 5, 7, 9, 10], naam: 'mixolydisch', uitleg: 'Majeur met een lage zevende toon. De klank van rock en blues.' },
        'mineur pentatoniek': { iv: [0, 3, 5, 7, 10], naam: 'mineur pentatoniek', uitleg: 'Vijf tonen zonder halve stappen ertussen. Bijna niets klinkt hier vals: daarom is dit de eerste ladder van veel gitaristen.' },
        'majeur pentatoniek': { iv: [0, 2, 4, 7, 9], naam: 'majeur pentatoniek', uitleg: 'De vijf vrolijkste tonen van majeur. Klinkt open, zoals veel volksmuziek.' },
        blues: { iv: [0, 3, 5, 6, 7, 10], naam: 'blues', uitleg: 'Mineur pentatoniek met één extra toon tussen vier en vijf: de blue note, die schuurt en daardoor zo menselijk klinkt.' }
    };
    const INTERVALLEN = ['prime (dezelfde toon)', 'kleine secunde', 'grote secunde', 'kleine terts', 'grote terts', 'kwart', 'overmatige kwart', 'kwint', 'kleine sext', 'grote sext', 'kleine septiem', 'grote septiem', 'octaaf'];
    const INTERVAL_GEVOEL = ['eenheid', 'schuurt sterk', 'een stapje', 'droevig', 'blij', 'open, onaf', 'onrustig, de duivelse kwart', 'stevig en stabiel', 'verlangend', 'warm', 'bluesy, wil verder', 'scherp, wil omhoog', 'dezelfde toon, hoger'];
    // akkoordsoorten: intervallen vanaf de grondtoon
    const AKKOORDEN = [
        { iv: [0, 4, 7], achter: '', soort: 'majeur', uitleg: 'grondtoon, grote terts en kwint: vrolijk' },
        { iv: [0, 3, 7], achter: 'm', soort: 'mineur', uitleg: 'grondtoon, kleine terts en kwint: droevig' },
        { iv: [0, 4, 7, 10], achter: '7', soort: 'dominant septiem', uitleg: 'majeur met een kleine septiem: wil naar huis' },
        { iv: [0, 4, 7, 11], achter: 'maj7', soort: 'groot septiem', uitleg: 'majeur met een grote septiem: dromerig' },
        { iv: [0, 3, 7, 10], achter: 'm7', soort: 'mineur septiem', uitleg: 'mineur met een kleine septiem: zacht en jazzy' },
        { iv: [0, 3, 6], achter: 'dim', soort: 'verminderd', uitleg: 'twee kleine tertsen op elkaar: gespannen' },
        { iv: [0, 4, 8], achter: 'aug', soort: 'overmatig', uitleg: 'twee grote tertsen op elkaar: zwevend' },
        { iv: [0, 5, 7], achter: 'sus4', soort: 'sus4', uitleg: 'de terts vervangen door een kwart: open, wacht op een besluit' },
        { iv: [0, 2, 7], achter: 'sus2', soort: 'sus2', uitleg: 'de terts vervangen door een secunde: luchtig' },
        { iv: [0, 7], achter: '5', soort: 'kwint', uitleg: 'alleen grondtoon en kwint, de powerchord: niet blij en niet droevig' }
    ];
    const ROMEINS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
    const TRAP_UITLEG = {
        0: 'thuis: hier voelt het af',
        1: 'onderweg: leidt vaak naar de vijfde trap',
        2: 'zijstap: lijkt op thuis, maar zachter',
        3: 'weg van huis: een stap opzij, licht en open',
        4: 'spanning: wil terug naar thuis (I)',
        5: 'de schaduw van thuis: het mineur-familielid',
        6: 'heel gespannen: wil omhoog naar thuis'
    };

    const pc = (n) => ((n % 12) + 12) % 12;
    const naam = (n) => NAMEN[pc(n)];

    const T = {
        NAMEN, LADDERS, INTERVALLEN,
        naam, nootNaam: (n) => NAMEN[pc(n)] + (Math.floor(n / 12) - 1),
        inLadder(noot, grond, ladder) { const l = (LADDERS[ladder] || LADDERS.majeur).iv; return l.includes(pc(noot - grond)); },
        // de dichtstbijzijnde noot die in de ladder zit
        naarLadder(noot, grond, ladder) { for (let d = 0; d < 7; d++) { if (T.inLadder(noot + d, grond, ladder)) return noot + d; if (T.inLadder(noot - d, grond, ladder)) return noot - d; } return noot; },
        interval(a, b) { const d = Math.abs(b - a); const k = d % 12; const oct = Math.floor(d / 12); return { halve: d, naam: d === 12 ? INTERVALLEN[12] : INTERVALLEN[k] + (oct ? ' plus ' + oct + ' octaaf' : ''), gevoel: INTERVAL_GEVOEL[d === 12 ? 12 : k] }; },
        // de toonsoort raden uit een lijst noten: welke ladder dekt de meeste noten,
        // met extra gewicht voor de grondtoon en de kwint (zo werkt je oor ook)
        raadToonsoort(noten, ladders) {
            if (!noten || !noten.length) return null;
            const telling = new Array(12).fill(0); noten.forEach(n => { telling[pc(typeof n === 'number' ? n : n.noot)] += (typeof n === 'number' ? 1 : (n.duur || 1)); });
            let best = null;
            (ladders || ['majeur', 'mineur']).forEach(lad => {
                const iv = LADDERS[lad].iv;
                for (let g = 0; g < 12; g++) {
                    let score = 0; for (let k = 0; k < 12; k++) { const binnen = iv.includes(pc(k - g)); score += binnen ? telling[k] : -telling[k] * 1.5; }
                    score += telling[g] * 0.8 + telling[pc(g + 7)] * 0.4;
                    if (!best || score > best.score) best = { grond: g, ladder: lad, score };
                }
            });
            return best ? { grond: best.grond, ladder: best.ladder, naam: NAMEN[best.grond] + ' ' + LADDERS[best.ladder].naam } : null;
        },
        // welk akkoord vormen deze noten? geeft de beste naam, ook bij omkeringen
        akkoord(noten) {
            const set = [...new Set(noten.map(pc))];
            if (set.length < 2) return null;
            let best = null;
            for (const grond of set) {
                const rel = set.map(x => pc(x - grond)).sort((a, b) => a - b);
                for (const a of AKKOORDEN) {
                    const dekt = a.iv.every(i => rel.includes(i)); const extra = rel.filter(i => !a.iv.includes(i)).length;
                    if (!dekt) continue;
                    const score = a.iv.length * 2 - extra * 3;
                    if (!best || score > best.score) best = { grond, akkoord: a, score };
                }
            }
            if (!best) return null;
            const laagste = Math.min(...noten); const omkering = pc(laagste) !== best.grond;
            return { grond: best.grond, naam: NAMEN[best.grond] + best.akkoord.achter, soort: best.akkoord.soort, uitleg: best.akkoord.uitleg + (omkering ? '. Niet de grondtoon onderin: een omkering' : '') };
        },
        // de trap van een akkoord in een toonsoort: I, ii, iii, IV, V, vi, vii
        trap(akkoordGrond, mineurAkkoord, grond, ladder) {
            const iv = (LADDERS[ladder] || LADDERS.majeur).iv; const rel = pc(akkoordGrond - grond);
            const i = iv.indexOf(rel); if (i < 0 || iv.length !== 7) return null;
            const r = ROMEINS[i]; return { roman: mineurAkkoord ? r.toLowerCase() : r, uitleg: TRAP_UITLEG[i] };
        },
        // de akkoorden die in een toonsoort thuishoren (drieklanken op elke toon van de ladder)
        akkoordenIn(grond, ladder) {
            const iv = (LADDERS[ladder] || LADDERS.majeur).iv; if (iv.length !== 7) return [];
            return iv.map((x, i) => { const n = [0, 2, 4].map(s => iv[(i + s) % 7] + (i + s >= 7 ? 12 : 0)); const a = T.akkoord(n.map(y => y + grond)); const tr = a ? T.trap(a.grond, /m(?!aj)|dim/.test(a.naam.slice(1)), grond, ladder) : null; return { noten: n.map(y => y + grond + 48), naam: a ? a.naam : '?', roman: tr ? tr.roman : '?', uitleg: tr ? tr.uitleg : '' }; });
        },
        // één zin uitleg over wat er klinkt: voor de regel onder de transportbalk
        uitleg(noten, grond, ladder) {
            if (!noten || !noten.length) return '';
            if (noten.length === 1) { const n = noten[0]; const binnen = T.inLadder(n, grond, ladder); return T.nootNaam(n) + (binnen ? ' zit in ' : ' zit niet in ') + NAMEN[grond] + ' ' + (LADDERS[ladder] || LADDERS.majeur).naam + (binnen ? '' : ': een kleurtoon, hij schuurt even'); }
            if (noten.length === 2) { const i = T.interval(noten[0], noten[1]); return 'Twee tonen: een ' + i.naam + ', klinkt ' + i.gevoel; }
            const a = T.akkoord(noten); if (!a) return noten.length + ' tonen, geen gangbaar akkoord';
            const tr = T.trap(a.grond, /m(?!aj)|dim/.test(a.naam.slice(1)), grond, ladder);
            return 'Akkoord ' + a.naam + ' (' + a.soort + '): ' + a.uitleg + (tr ? '. In ' + NAMEN[grond] + ' ' + (LADDERS[ladder] || LADDERS.majeur).naam + ' is dat trap ' + tr.roman + ', ' + tr.uitleg : '');
        }
    };
    window.SWT = window.SWT || {};
    SWT.theorie = T;
})();
