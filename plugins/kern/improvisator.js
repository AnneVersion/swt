'use strict';
/* De improvisator, versie 2: speelt als een muzikant in een stijl, en nooit twee keer hetzelfde.

   Hoe hij denkt:
   - Vorm. Hij speelt in rondes van acht maten: een thema (A), een variatie
     daarop (A'), een tegenthema dat hoger en voller is (B), en een slot dat het
     thema terugbrengt en op de grondtoon eindigt (A''). Daarna een nieuwe ronde
     met een nieuw thema.
   - Variatie. A' en A'' maken hij van het thema met bewerkingen die muzikanten
     ook gebruiken: verschuiven in de toonladder, de lijn omkeren, het ritme een
     zestiende verschuiven, een stuk herhalen, versieringen toevoegen. Welke,
     kiest hij elke keer opnieuw.
   - Stijl. Elke stijl heeft een eigen woordenschat: ritmes per maat, swing,
     hoe kort de noten zijn, zachte "spooknoten", chromatische opstapjes, en
     een eigen akkoordschema. Funk klinkt daardoor anders dan jazz of latin.
   - Harmonie. Op de zware tellen zoekt hij tonen uit het akkoord van dat moment;
     daartussen stapjes uit de toonladder of een halve toon ernaast die oplost.
     Geeft het instrument zelf akkoorden door (o.akkoord), dan volgt hij die.
   - Spanning. Binnen een ronde loopt de dichtheid en de hoogte op naar B, en
     daarna weer af.
   - Luisteren. Speel jij een zinnetje en wacht je, dan antwoordt hij met jouw
     ritme en een variatie op jouw noten.

   Gebruik (gelijk aan versie 1):
     const imp = SWT.maakImprovisator({ speel(noot, t, { kracht, duur }), ladder() -> intervallen, grond() -> 0..11,
                                        bereik() -> [laag, hoog], akkoord?(maat) -> [toonklassen] });
     imp.zet({ deel, dichtheid, sprong, lengte, stijl, meespelen }); imp.start(); imp.stop(); imp.hoor(noot); imp.proef(maten) */
(function () {
    // ---- de stijlen. Ritmes per maat in zestienden: x = noot, - = doorklinken, . = rust, g = spooknoot (zacht, kort)
    const STIJLEN = {
        zingend: { naam: 'zingend', swing: 0, staccato: 0.95, spook: 0, chromatisch: 0, herhaal: 0.1, sprongKans: 0.12, inLadder: true,
            ritmes: ['x---x-x-x-----..', 'x-x-x---x-x-x---', 'x-----x.x-x-x---', 'x---x---x-x-x-x-', '..x-x-x-x-------', 'x-x-x-x-x---x---'],
            schema: { majeur: [[0, ''], [7, ''], [9, 'm'], [5, '']], mineur: [[0, 'm'], [8, ''], [3, ''], [10, '']] } },
        rustig: { naam: 'rustig', swing: 0, staccato: 1, spook: 0, chromatisch: 0, herhaal: 0.15, sprongKans: 0.08, inLadder: true,
            ritmes: ['x-------x---x---', 'x-----------x---', '....x-------x---', 'x-------x-------', 'x---x-------....'],
            schema: { majeur: [[0, 'maj7'], [5, 'maj7']], mineur: [[0, 'm7'], [5, 'm7']] } },
        blues: { naam: 'blues', swing: 0.16, staccato: 0.8, spook: 0.05, chromatisch: 0.18, herhaal: 0.25, sprongKans: 0.15, blueNote: 0.2,
            ritmes: ['x--.x.x.x--.x...', '..x.x.x-x---..x.', 'x.x.x---x.x.x---', 'x-x.x--.....x.x.', '..x-x.x.x-------'],
            schema: { majeur: [[0, '7'], [5, '7'], [0, '7'], [0, '7'], [5, '7'], [5, '7'], [0, '7'], [7, '7']], mineur: [[0, 'm7'], [5, 'm7'], [0, 'm7'], [0, 'm7'], [5, 'm7'], [5, 'm7'], [0, 'm7'], [7, '7']] } },
        funk: { naam: 'funk', swing: 0.06, staccato: 0.45, spook: 0.22, chromatisch: 0.2, herhaal: 0.3, sprongKans: 0.2, octaaf: 0.12,
            ritmes: ['x.gx..x.x.gx.x..', 'x..x.gx...x.gxx.', '.x.xx..g.x..x.x.', 'xx..x.g.x..xg.x.', 'x.x..x.gx.x..xg.', '..xg.x..x.gx.x.x', 'x..gx.x..x.x..g.'],
            schema: { majeur: [[0, '7'], [0, '7'], [5, '7'], [0, '7']], mineur: [[0, 'm7'], [0, 'm7'], [5, '7'], [0, 'm7']] } },
        jazz: { naam: 'jazz', swing: 0.2, staccato: 0.85, spook: 0.08, chromatisch: 0.3, herhaal: 0.05, sprongKans: 0.25, omspelen: 0.25,
            ritmes: ['x-x.x-x.x.x-x-..', 'x.x.x---..x.x.x.', '..x.x.x.x---x.x.', 'x-x-x.x.x.x.x---', 'x.x.x.x...x.x.x.', '....x.x.x.x.x---'],
            schema: { majeur: [[2, 'm7'], [7, '7'], [0, 'maj7'], [0, 'maj7']], mineur: [[2, 'm7b5'], [7, '7'], [0, 'm7'], [0, 'm7']] } },
        latin: { naam: 'latin', swing: 0, staccato: 0.6, spook: 0.06, chromatisch: 0.08, herhaal: 0.15, sprongKans: 0.18, arpeggio: 0.35,
            ritmes: ['x..x..x...x.x...', 'x..x...x..x.x...', '.x.x..x.x..x.x..', 'x..x..x.x.x.x...', '..x..x..x..x.x..'],
            schema: { majeur: [[0, ''], [5, ''], [7, '7'], [0, '']], mineur: [[0, 'm'], [5, 'm'], [7, '7'], [0, 'm']] } },
        rock: { naam: 'rock', swing: 0, staccato: 0.7, spook: 0.04, chromatisch: 0.08, herhaal: 0.3, sprongKans: 0.15, octaaf: 0.08,
            ritmes: ['x-x-x.x.x-x-x...', 'x.x.x.x.x---x.x.', 'x---x.x.x.x.x---', '..x.x.x.x---x---'],
            schema: { majeur: [[0, ''], [10, ''], [5, ''], [0, '']], mineur: [[0, 'm'], [10, ''], [8, ''], [7, '']] } },
        druk: { naam: 'druk', swing: 0, staccato: 0.75, spook: 0.1, chromatisch: 0.12, herhaal: 0.15, sprongKans: 0.25,
            ritmes: ['xxxxxx.xxxxx.xxx', 'x.xxx.xxx.xxx.xx', 'xxx.xxx.xxxxxx..', 'x.x.xxxxx.x.xxxx'],
            schema: { majeur: [[0, ''], [5, ''], [7, ''], [0, '']], mineur: [[0, 'm'], [5, 'm'], [7, ''], [0, 'm']] } }
    };
    const SOORT = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m7b5: [0, 3, 6, 10] };
    const pc = (n) => ((n % 12) + 12) % 12;
    const kies = (lijst) => lijst[Math.floor(Math.random() * lijst.length)];
    // de lijst voor keuzemenu's, met uitleg
    SWT.improStijlen = [['zingend', 'zingend'], ['funk', 'funk'], ['jazz', 'jazz'], ['blues', 'blues'], ['latin', 'latin'], ['rock', 'rock'], ['rustig', 'rustig'], ['druk', 'druk']];

    SWT.maakImprovisator = function (o) {
        const S = { deel: 0.5, dichtheid: 0.6, sprong: 3, lengte: 0.9, stijl: 'zingend', meespelen: true, rust: 0.5 };
        let timer = null, aan = false, rij = [], tot = 0;
        let ronde = 0, zinInRonde = 0, thema = null, vorigeNoot = null, maatTeller = 0;
        const gehoord = []; let laatsteEigen = -99;
        const ctx_ = () => SWT.host.ctx(); const tel = () => SWT.host.slagDuur();
        const stijl = () => STIJLEN[S.stijl] || STIJLEN.zingend;
        const lad = () => { const l = o.ladder(); return l && l.length ? l : [0, 2, 4, 5, 7, 9, 11]; };
        const isMineur = () => lad().includes(3) && !lad().includes(4);
        const inLadder = (n) => lad().includes(pc(n - o.grond()));
        const [laag, hoog] = [() => o.bereik()[0], () => o.bereik()[1]];
        // het akkoord in maat m (van de ronde): toonklassen, plus de grondtoon apart
        function akkoordIn(m) {
            if (o.akkoord) { const a = o.akkoord(m); if (a && a.length) return { tonen: a.map(pc), grond: pc(a[0]) }; }
            const sch = stijl().schema[isMineur() ? 'mineur' : 'majeur']; const [r, s] = sch[m % sch.length];
            const g = pc(o.grond() + r); let tonen = SOORT[s].map(i => pc(g + i));
            if (stijl().inLadder) tonen = tonen.filter(t => lad().includes(pc(t - o.grond()))).concat([g]);
            return { tonen: [...new Set(tonen)], grond: g };
        }
        // dichtstbijzijnde noot met een toonklasse uit de lijst
        const naar = (van, klassen) => { let best = van, af = 99; for (let d = -7; d <= 7; d++) { const n = van + d; if (n < laag() || n > hoog()) continue; if (klassen.includes(pc(n)) && Math.abs(d) < af) { af = Math.abs(d); best = n; } } return best; };
        // een stap van n stappen in de toonladder
        function stapLadder(van, n) { let x = van; const r = Math.sign(n); for (let i = 0; i < Math.abs(n); i++) { x += r; let veilig = 0; while (!inLadder(x) && veilig++ < 3) x += r; } return x; }
        function binnen(n) { while (n > hoog()) n -= 12; while (n < laag()) n += 12; return n; }

        // ---- een nieuw thema: ritme (twee maten) en een melodische lijn als stappen
        function maakRitme(intensiteit) {
            const st = stijl(); const uit = [];
            for (let maat = 0; maat < 2; maat++) {
                // patronen kiezen met een aantal noten dat past bij de dichtheid
                const wens = (2 + S.dichtheid * 9) * intensiteit * (S.deel <= 0.25 ? 1.25 : S.deel >= 1 ? 0.6 : 1);
                const gewogen = st.ritmes.map(r => ({ r, w: Math.exp(-Math.abs((r.match(/[xg]/g) || []).length - wens) * 0.7) }));
                let x = Math.random() * gewogen.reduce((a, b) => a + b.w, 0), pat = gewogen[0].r; for (const g of gewogen) { x -= g.w; if (x <= 0) { pat = g.r; break; } }
                // het laatste stuk van de zin: rustiger, zodat hij ademt
                if (maat === 1) pat = pat.slice(0, 10) + (Math.random() < 0.6 ? 'x-----' : 'x---..');
                for (let i = 0; i < 16; i++) { const c = pat[i]; if (c !== 'x' && c !== 'g') continue; let l = 1; while (i + l < 16 && pat[i + l] === '-') l++; uit.push({ pos: maat * 4 + i / 4, l: l / 4, spook: c === 'g' }); }
            }
            return uit;
        }
        function maakLijn(n) { const st = stijl(); const lijn = []; let r = Math.random() < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) { const x = Math.random(); let s; if (x < st.herhaal) s = 0; else if (x < 1 - st.sprongKans) s = r; else s = r * (2 + Math.floor(Math.random() * Math.max(1, S.sprong - 1))); lijn.push(s); if (Math.random() < 0.3) r = -r; } return lijn; }

        // ---- bewerkingen op een thema
        const BEWERK = {
            verschuif: (t) => ({ ritme: t.ritme, lijn: t.lijn, start: (Math.random() < 0.5 ? 2 : -2) }),
            omkeren: (t) => ({ ritme: t.ritme, lijn: t.lijn.map(s => -s), start: 0 }),
            versprongen: (t) => ({ ritme: t.ritme.map(n => ({ ...n, pos: Math.min(7.75, n.pos + 0.25) })), lijn: t.lijn, start: 0 }),
            herhaalHelft: (t) => { const h = t.ritme.filter(n => n.pos < 4); const r = h.concat(h.map(n => ({ ...n, pos: n.pos + 4 }))); return { ritme: r, lijn: t.lijn.slice(0, h.length).concat(t.lijn.slice(0, h.length).map(s => s)), start: 1 }; },
            versier: (t) => { const r = []; t.ritme.forEach(n => { if (n.l >= 0.5 && Math.random() < 0.5) { r.push({ ...n, l: n.l / 2 }); r.push({ pos: n.pos + n.l / 2, l: n.l / 2, spook: false, versiering: true }); } else r.push(n); }); return { ritme: r, lijn: r.map((n, i) => n.versiering ? (Math.random() < 0.5 ? 1 : -1) : (t.lijn[i] === undefined ? 1 : t.lijn[i])), start: 0 }; }
        };
        function vergelijkbaar(a, b) { const sa = new Set(a.map(n => n.pos.toFixed(2))), sb = new Set(b.map(n => n.pos.toFixed(2))); let gelijk = 0; sa.forEach(x => { if (sb.has(x)) gelijk++; }); return gelijk / Math.max(sa.size, sb.size); }

        // ---- een zin van twee maten omzetten in noten, vanaf tijd t0
        function zin(t0, deel, slot) {
            const st = stijl(); const T = tel();
            const ritme = deel.ritme.slice().sort((a, b) => a.pos - b.pos);
            const intensiteit = [0.85, 0.95, 1.2, 1][zinInRonde];
            const registers = [0, 0, 3, 0];
            if (vorigeNoot === null || vorigeNoot < laag() || vorigeNoot > hoog()) { const a = akkoordIn(0); vorigeNoot = naar(Math.round((laag() + hoog()) / 2), [a.grond]); }
            let n = stapLadder(vorigeNoot, (deel.start || 0) + (zinInRonde === 2 ? registers[2] : 0));
            const uit = [];
            ritme.forEach((x, i) => {
                const maatIn = Math.floor(x.pos / 4); const a = akkoordIn(maatTeller + maatIn);
                const sterk = Math.abs((x.pos * 4) % 4) < 1e-6; const laatste = i === ritme.length - 1;
                if (i > 0) n = stapLadder(n, deel.lijn[i % deel.lijn.length] || 0);
                if (st.octaaf && Math.random() < st.octaaf) n += Math.random() < 0.5 ? 12 : -12;
                n = binnen(n);
                if (sterk || laatste) n = naar(n, a.tonen);                          // zware tel: akkoordtoon
                else if (!inLadder(n)) n = stapLadder(n, 1);
                if (laatste) n = slot ? naar(n, [pc(o.grond())]) : naar(n, a.tonen.filter(t => t !== pc(o.grond())).length ? a.tonen.filter(t => t !== pc(o.grond())) : a.tonen);
                // chromatisch opstapje: een halve toon onder (of boven) de volgende sterke noot, die er meteen naar oplost
                const volgende = ritme[i + 1]; let kleur = null;
                if (!sterk && !laatste && volgende && Math.abs((volgende.pos * 4) % 4) < 1e-6 && Math.random() < st.chromatisch) { const doel = naar(n, akkoordIn(maatTeller + Math.floor(volgende.pos / 4)).tonen); kleur = doel + (Math.random() < 0.7 ? -1 : 1); }
                // blue note in de blues: de verlaagde kwint, op weg naar de kwint
                if (st.blueNote && !sterk && !laatste && Math.random() < st.blueNote) { const kw = naar(n, [pc(o.grond() + 7)]); kleur = kw - 1; }
                // omspelen in de jazz: boven en onder de doeltoon, dan de doeltoon
                let noot = kleur !== null ? kleur : n;
                while (noot > hoog()) noot -= 12; while (noot < laag()) noot += 12;   // in bereik blijven met dezelfde toon
                const swing = Math.abs((x.pos % 1) - 0.5) < 1e-6 ? st.swing : 0;
                let duur = Math.max(0.06, x.l * T * st.staccato * S.lengte); if (laatste) duur = Math.max(duur, T * 1.5);
                let kracht = (sterk ? 0.92 : 0.72) * (0.85 + 0.15 * intensiteit) + (Math.random() - 0.5) * 0.1;
                if (x.spook) { kracht = 0.28; duur = Math.min(duur, T * 0.12); }
                uit.push({ t: t0 + (x.pos + swing) * T, noot: Math.max(laag(), Math.min(hoog(), noot)), kracht: Math.max(0.2, Math.min(1, kracht)), duur, slot: laatste, pos: x.pos });
                if (kleur === null) vorigeNoot = n;
            });
            return uit;
        }

        // ---- de ronde: A, A', B, A''
        function volgendeZin(t0) {
            const st = stijl();
            if (zinInRonde === 0 || !thema) { thema = { ritme: maakRitme(0.9), lijn: null }; thema.lijn = maakLijn(thema.ritme.length); }
            let deel, soort;
            if (zinInRonde === 0) { deel = { ritme: thema.ritme, lijn: thema.lijn, start: 0 }; soort = 'thema'; }
            else if (zinInRonde === 1) { deel = BEWERK[kies(['verschuif', 'omkeren', 'versier', 'versprongen'])](thema); soort = 'variatie'; }
            else if (zinInRonde === 2) { const r = maakRitme(1.25); deel = { ritme: r, lijn: maakLijn(r.length), start: 0 }; soort = 'tegenthema'; }
            else { deel = BEWERK[kies(['verschuif', 'herhaalHelft', 'versier'])](thema); soort = 'slot'; }
            const noten = zin(t0, deel, zinInRonde === 3).map(n => Object.assign(n, { zin: ronde * 4 + zinInRonde, soort, antwoord: zinInRonde === 1 || zinInRonde === 3, ronde, gelijkenis: soort === 'variatie' || soort === 'slot' ? vergelijkbaar(deel.ritme, thema.ritme) : null }));
            rij.push(...noten);
            maatTeller += 2; zinInRonde = (zinInRonde + 1) % 4; if (zinInRonde === 0) { ronde++; thema = null; }
            // ademen na de variatie en het slot
            const adem = (soort === 'slot' ? 4 : soort === 'variatie' ? 2 : 0) * S.rust;
            return t0 + (8 + adem) * tel();
        }

        // ---- antwoorden op wat de speler speelde
        function antwoordOpSpeler(t0) {
            const T = tel(); const eerste = gehoord[0].t;
            const ritme = gehoord.map((x, i) => ({ pos: Math.min(7.5, Math.round((x.t - eerste) / (T / 4)) / 4), l: 0.5, spook: false })).filter((x, i, a) => i === 0 || x.pos > a[i - 1].pos);
            ritme.forEach((x, i) => { x.l = i < ritme.length - 1 ? Math.max(0.25, ritme[i + 1].pos - x.pos) : 1; });
            const lijn = gehoord.map((x, i) => i ? Math.sign(x.noot - gehoord[i - 1].noot) * (Math.random() < 0.5 ? 1 : 2) : 0);
            vorigeNoot = gehoord[gehoord.length - 1].noot; gehoord.length = 0;
            const deel = BEWERK[kies(['omkeren', 'verschuif', 'versier'])]({ ritme, lijn });
            const z = zinInRonde; zinInRonde = 3; const noten = zin(t0, deel, true).map(n => Object.assign(n, { soort: 'antwoord op jou', antwoord: true })); zinInRonde = z;
            rij.push(...noten); return t0 + 8 * T;
        }

        function lus() {
            if (!aan) return;
            const c = ctx_(); const nu = c.currentTime; SWT.host.klok();
            const T = tel();
            if (S.meespelen && gehoord.length >= 3 && nu - laatsteEigen > T * 1.2 && nu - laatsteEigen < T * 3) { rij = rij.filter(x => x.t < nu + 0.05); tot = antwoordOpSpeler(SWT.host.volgendeTel(nu + 0.05, T)); }
            if (S.meespelen && nu - laatsteEigen < T * 1.2) { rij = rij.filter(x => x.t < nu + 0.05); tot = Math.max(tot, nu); }
            while (tot < nu + 0.4 && (!S.meespelen || nu - laatsteEigen > T * 1.2)) { const start = tot > nu ? tot : SWT.host.volgendeTel(nu + 0.05, T * 4); tot = volgendeZin(start); }
            const grens = nu + 0.12; const nuSpelen = rij.filter(x => x.t < grens); rij = rij.filter(x => x.t >= grens);
            nuSpelen.forEach(x => { if (x.t >= nu - 0.02) { try { o.speel(x.noot, Math.max(nu, x.t), { kracht: x.kracht, duur: x.duur }); } catch (e) { console.warn('improvisator', e); } } });
        }
        const reset = () => { rij = []; tot = 0; ronde = 0; zinInRonde = 0; thema = null; vorigeNoot = null; maatTeller = 0; };
        return {
            S,
            zet(nieuw) { Object.assign(S, nieuw); },
            start() { if (aan) return; aan = true; reset(); timer = setInterval(lus, 25); },
            stop() { aan = false; clearInterval(timer); timer = null; rij = []; },
            aan: () => aan,
            hoor(noot) { const nu = ctx_().currentTime; while (gehoord.length && nu - gehoord[0].t > tel() * 8) gehoord.shift(); gehoord.push({ t: nu, noot }); laatsteEigen = nu; if (gehoord.length > 24) gehoord.shift(); },
            // voor de test en de notenbewerker: een aantal maten uitrekenen zonder te spelen
            proef(maten) { const oud = rij; reset(); let t = 0; while (t < (maten || 8) * 4 * tel()) t = volgendeZin(t); const uit = rij; rij = oud; return uit; },
            stijlen: STIJLEN
        };
    };
})();
