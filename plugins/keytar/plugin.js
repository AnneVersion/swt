'use strict';
/* Keytar: een klavier dat je draagt als een gitaar.

   De rechterhand speelt de toetsen, de linkerhand de hals: een strook die de
   toon buigt (zoals een gitarist een snaar trekt) en een strook die de klank
   opent. Zo speel je een solo met expressie, staand en in beweging.
   Eigen ontwerp in de stijl van Sisters with Transistors; het geluid komt van
   de Stemkast-motor (plugins/stemkast/plugin.js).

   Bediening: muis of aanraking op de toetsen en de hals, de letters van je
   toetsenbord (Z tot M en Q tot U), of een midi-keyboard via de plugin Midi. */
(function () {
    // klanken: aanpassingen op de Stemkast, voor solo's
    const KLANKEN = [
        { naam: 'Solo', uitleg: 'Twee zaagtanden op één toon, glijden tussen de noten: de klassieke synthsolo', zet: { stemmen: 'unisono', glide: 0.05, 'osc1.golf': 'sawtooth', 'osc2.golf': 'sawtooth', 'osc2.fijn': 14, 'mix.o2': 0.8, 'filter.cutoff': 0.6, 'filter.reso': 0.25, 'filter.egInt': 0.35, 'aeg.a': 0.005, 'aeg.s': 0.9, 'aeg.r': 0.25, 'echo.diepte': 0.25, 'modfx.diepte': 0.2, 'patch.2.bron': 'wiel', 'patch.2.doel': 'cutoff', 'patch.2.int': 0.5 } },
        { naam: 'Funky', uitleg: 'Kort en scherp, het filter klapt bij elke aanslag open: voor ritmische partijen', zet: { stemmen: 'poly', glide: 0, 'osc1.golf': 'square', 'osc2.golf': 'sawtooth', 'osc2.halve': 12, 'mix.o2': 0.35, 'filter.cutoff': 0.28, 'filter.reso': 0.55, 'filter.egInt': 0.7, 'feg.a': 0.001, 'feg.d': 0.16, 'feg.s': 0.05, 'aeg.a': 0.001, 'aeg.d': 0.3, 'aeg.s': 0.2, 'aeg.r': 0.12, 'echo.diepte': 0.1, 'modfx.diepte': 0, 'patch.2.bron': 'wiel', 'patch.2.doel': 'cutoff', 'patch.2.int': 0.6 } },
        { naam: 'Koper', uitleg: 'Zwelt kort aan, zoals blazers: voor akkoordstoten', zet: { stemmen: 'poly', glide: 0, 'osc1.golf': 'sawtooth', 'osc2.golf': 'sawtooth', 'osc2.fijn': 9, 'mix.o2': 0.7, 'filter.cutoff': 0.4, 'filter.reso': 0.1, 'filter.egInt': 0.45, 'feg.a': 0.06, 'feg.d': 0.5, 'feg.s': 0.5, 'aeg.a': 0.03, 'aeg.s': 0.85, 'aeg.r': 0.3, 'modfx.soort': 'ensemble', 'modfx.diepte': 0.4, 'echo.diepte': 0.15, 'patch.2.bron': 'wiel', 'patch.2.doel': 'cutoff', 'patch.2.int': 0.5 } },
        { naam: 'Fluit', uitleg: 'Een zachte sinus met adem en vibrato: voor rustige melodieën', zet: { stemmen: 'mono', glide: 0.08, 'osc1.golf': 'sine', 'mix.o2': 0, 'mix.ruis': 0.12, 'filter.cutoff': 0.75, 'filter.reso': 0, 'filter.egInt': 0, 'aeg.a': 0.06, 'aeg.s': 0.9, 'aeg.r': 0.35, 'patch.0.bron': 'lfo2', 'patch.0.doel': 'toon', 'patch.0.int': 0.04, 'echo.diepte': 0.3, 'patch.2.bron': 'wiel', 'patch.2.doel': 'cutoff', 'patch.2.int': 0.4 } }
    ];
    const schrijf = (o, pad, v) => { const d = pad.split('.'); const l = d.pop(); const x = d.reduce((y, k) => y[k], o); x[l] = v; };

    SWT.registreer({
        id: 'keytar', naam: 'Keytar', knop: 'Keytar',
        uitleg: 'Een klavier dat je draagt als een gitaar: toetsen voor de noten, de hals om de toon te buigen en de klank te openen',
        open(host) {
            const T = SWT.theorie;
            const toets = {};
            const m = SWT.maakStemkastMotor(host, {
                licht: (n, aan) => { const el = toets[n]; if (el) el.classList.toggle('in', aan); },
                allesUit: () => Object.values(toets).forEach(e => e.classList.remove('in'))
            });
            const st = { klank: 0, octaaf: 0, buigBereik: 2 };
            function kies(i) {
                st.klank = i; m.allesUit(); m.klank(0);
                const p = m.P; Object.entries(KLANKEN[i].zet).forEach(([pad, v]) => schrijf(p, pad, v)); p.naam = KLANKEN[i].naam; m.zetBus();
                klankKnoppen.forEach((b, j) => b.classList.toggle('aan', j === i)); uitleg.textContent = KLANKEN[i].uitleg;
            }
            const k = host.kast({ id: 'keytar', model: 'Keytar', naar: 'Een klavier dat je draagt als een gitaar: de toetsen voor de noten, de hals voor de expressie', breedte: 1200 });
            const balk = document.createElement('div'); balk.className = 'keytarbalk'; k.plaat.appendChild(balk);
            const klankKnoppen = KLANKEN.map((kl, i) => { const b = document.createElement('button'); b.className = 'mini'; b.textContent = kl.naam; b.title = kl.uitleg; b.onclick = () => kies(i); balk.appendChild(b); return b; });
            const oct = (d) => { st.octaaf = Math.max(-2, Math.min(2, st.octaaf + d)); octW.textContent = (st.octaaf > 0 ? '+' : '') + st.octaaf; };
            const om = document.createElement('button'); om.className = 'mini'; om.textContent = 'Octaaf −'; om.onclick = () => oct(-1); balk.appendChild(om);
            const octW = document.createElement('b'); octW.className = 'keytaroct'; octW.textContent = '0'; balk.appendChild(octW);
            const op = document.createElement('button'); op.className = 'mini'; op.textContent = 'Octaaf +'; op.onclick = () => oct(1); balk.appendChild(op);
            const bb = document.createElement('select'); bb.title = 'Hoe ver de buigstrook de toon buigt'; [[1, 'buigen: halve toon'], [2, 'buigen: hele toon'], [12, 'buigen: octaaf']].forEach(([v, t]) => bb.add(new Option(t, v))); bb.value = '2'; bb.onchange = () => { st.buigBereik = +bb.value; }; balk.appendChild(bb);
            const uitleg = document.createElement('span'); uitleg.className = 'swtklein keytaruitleg'; balk.appendChild(uitleg);

            // het instrument: een lichaam met de toetsen, een hals met twee stroken
            const inst = document.createElement('div'); inst.className = 'keytar'; k.plaat.appendChild(inst);
            const hals = document.createElement('div'); hals.className = 'keytarhals'; inst.appendChild(hals);
            const buig = document.createElement('div'); buig.className = 'keytarstrook buig'; buig.title = 'Buigstrook: sleep links of rechts om de toon te buigen. Laat los en hij veert terug'; buig.innerHTML = '<i></i><span>buigen</span>'; hals.appendChild(buig);
            const mod = document.createElement('div'); mod.className = 'keytarstrook mod'; mod.title = 'Klankstrook: sleep naar rechts om de klank te openen. Blijft staan waar je loslaat'; mod.innerHTML = '<i></i><span>klank</span>'; hals.appendChild(mod);
            const kop = document.createElement('div'); kop.className = 'keytarkop'; kop.innerHTML = '<span>SWT</span>'; hals.appendChild(kop);
            const lijf = document.createElement('div'); lijf.className = 'keytarlijf'; inst.appendChild(lijf);
            const klavier = document.createElement('div'); klavier.className = 'swtklavier keytarklavier'; lijf.appendChild(klavier);
            for (let n = 48; n <= 84; n++) { const t = document.createElement('div'); t.className = 'swttoets' + ([1, 3, 6, 8, 10].includes(n % 12) ? ' zwart' : ''); t.dataset.noot = n; if (n % 12 === 0) { const s = document.createElement('span'); s.textContent = T ? T.nootNaam(n) : ''; t.appendChild(s); } klavier.appendChild(t); toets[n] = t; }
            const theorie = document.createElement('p'); theorie.className = 'notenuitleg'; theorie.textContent = 'Noten: klik een toets, gebruik de letters Z tot M (laag) en Q tot U (hoog), of een keyboard via de plugin Midi. Aanslag: klik onderaan een toets voor hard, bovenaan voor zacht; op een keyboard telt hoe hard je drukt. Expressie: sleep op de hals, buigen veert terug en klank blijft staan. Op een keyboard doen het pitchbend-wiel en het modulatiewiel hetzelfde, en je ziet de stroken meebewegen.'; k.plaat.appendChild(theorie);

            // spelen
            const vast = new Set();
            const aan = (n, kr) => { const nn = n + st.octaaf * 12; vast.add(nn); m.noteOn(nn, kr === undefined ? 0.85 : kr); if (T && vast.size) { const ts = (SWT.daw && SWT.daw.project.toonsoort) || { grond: 0, ladder: 'majeur' }; theorie.textContent = T.uitleg([...vast].sort((a, b) => a - b), ts.grond, ts.ladder); } };
            const los = (n) => { const nn = n + st.octaaf * 12; vast.delete(nn); m.noteOff(nn); };
            let muis = null;
            klavier.addEventListener('pointerdown', e => { const t = e.target.closest('.swttoets'); if (!t) return; e.preventDefault(); klavier.setPointerCapture(e.pointerId); muis = +t.dataset.noot; const r = t.getBoundingClientRect(); aan(muis, 0.5 + 0.5 * Math.min(1, (e.clientY - r.top) / r.height)); });
            klavier.addEventListener('pointermove', e => { if (muis === null) return; const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest && el.closest('.swttoets'); if (t && +t.dataset.noot !== muis) { los(muis); muis = +t.dataset.noot; aan(muis); } });
            const muisLos = () => { if (muis !== null) { los(muis); muis = null; } };
            klavier.addEventListener('pointerup', muisLos); klavier.addEventListener('pointercancel', muisLos);
            // de buigstrook veert terug, de klankstrook blijft staan
            const strook = (el, terugveren, bij) => {
                const zet = (e) => { const r = el.getBoundingClientRect(); const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); el.querySelector('i').style.left = (x * 100) + '%'; bij(x); };
                el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); el.classList.add('aan'); zet(e); });
                el.addEventListener('pointermove', e => { if (el.classList.contains('aan')) zet(e); });
                const uit = () => { el.classList.remove('aan'); if (terugveren) { el.querySelector('i').style.left = '50%'; bij(0.5); } };
                el.addEventListener('pointerup', uit); el.addEventListener('pointercancel', uit);
            };
            strook(buig, true, x => m.buig((x - 0.5) * 2 * st.buigBereik / 2));
            strook(mod, false, x => { m.wiel.offset.setTargetAtTime(x, m.c.currentTime, 0.02); });
            buig.querySelector('i').style.left = '50%'; mod.querySelector('i').style.left = '0%';
            // toetsenbord van de computer
            const ingedrukt = new Set();
            const kd = (e) => { if (!SWT.open.keytar || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (['INPUT', 'SELECT', 'TEXTAREA'].includes((document.activeElement || {}).tagName)) return; const n = typeof nootVoorToets === 'function' ? nootVoorToets(e.key.toLowerCase()) : -1; if (n < 0) return; e.preventDefault(); e.stopPropagation(); ingedrukt.add(e.key.toLowerCase()); aan(n); };
            const ku = (e) => { const key = e.key.toLowerCase(); if (!ingedrukt.has(key)) return; ingedrukt.delete(key); const n = nootVoorToets(key); if (n >= 0) los(n); };
            document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true);

            kies(0);
            const weg = host.sluitBij('keytar', k, () => { document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true); m.vernietig(); });
            return {
                verbind: (node) => m.verbind && m.verbind(node),
                noteOn: (n, v) => aan(n - st.octaaf * 12, v), noteOff: (n) => los(n - st.octaaf * 12), allesUit: () => { vast.clear(); m.allesUit(); },
                buig: (x) => { m.buig(x * st.buigBereik / 2); buig.querySelector('i').style.left = (50 + x * 50) + '%'; }, cc: (nr, w) => {
                    // modwiel (1) is de klankstrook; de draaiknoppen van een synth zoals de microKORG (Anne, 11-11-2026): cutoff 74, resonance 71, attack 73, decay 75, release 72, volume 7
                    if (nr === 1) { m.wiel.offset.setTargetAtTime(w / 127, m.c.currentTime, 0.02); mod.querySelector('i').style.left = (w / 127 * 100) + '%'; return; }
                    const P = m.P, v = w / 127; let raak = true;
                    if (nr === 74) P.filter.cutoff = v; else if (nr === 71) P.filter.reso = v; else if (nr === 73) P.aeg.a = v * 1.5; else if (nr === 75) P.aeg.d = v * 2; else if (nr === 72) P.aeg.r = v * 3; else if (nr === 7 && P.volume !== undefined) P.volume = v; else raak = false;
                    if (raak) m.zetBus();
                },
                motor: m, kies, sluit: weg, niveau: () => m.niveau()
            };
        }
    });
})();
