'use strict';
/* De indeling van de studio.

   Eén transportbalk, een rij instrumenten, links de bibliotheek, in het midden de
   tijdlijn, rechts wat je hebt gekozen, onder het mengpaneel. De onderdelen zelf
   blijven werken zoals ze werkten; deze laag zet ze alleen op hun plek.

   Oude delen die door iets nieuws zijn vervangen, staan als plugin in de rij
   instrumenten: Synth (de oude synth) en Pads en groepen (maat, lus, groepen,
   meerdere pads, willekeurig spelen, opnemen wat je hoort). */
(function () {
    const $ = (s, r) => (r || document).querySelector(s);
    const el = (tag, klas, html) => { const e = document.createElement(tag); if (klas) e.className = klas; if (html !== undefined) e.innerHTML = html; return e; };
    const blokMet = (titel) => [...document.querySelectorAll('.rekbinnen > .blok')].find(b => { const h = b.querySelector('h2'); return h && h.textContent.trim() === titel; });

    // een geparkeerde plek voor onderdelen die in een pluginvenster horen
    const parkeer = el('div', 'swparkeer'); parkeer.hidden = true;

    // ------------------------------------------------------------ oude delen als plugin
    function blokPlugin(id, naam, knop, uitleg, blokken) {
        SWT.registreer({
            id, naam, knop, uitleg,
            open(host) {
                const k = host.kast({ id, model: naam, naar: uitleg, breedte: 1000 });
                const binnen = el('div', 'swblokken'); k.plaat.appendChild(binnen);
                blokken().forEach(b => { if (!b) return; binnen.appendChild(b); if (b.classList.contains('blok') && blokken().length === 1) b.classList.add('open'); });   // één blok: meteen open
                const weg = host.sluitBij(id, k, () => blokken().forEach(b => b && parkeer.appendChild(b)));
                return { sluit: weg };
            }
        });
    }

    function richtIn() {
        const daw = $('#daw'); const kast = $('#kast');
        if (!daw || !kast || !$('.dawvlak', daw) || document.body.classList.contains('swindeling')) return false;
        document.body.classList.add('swindeling');
        document.body.appendChild(parkeer);

        // --- kop: de grote naamplaat weg, de links naar een Help-menu
        const kop = $('header.kop'); const help = el('details', 'swhelp'); help.innerHTML = '<summary title="Rondleiding, demo\'s en uitleg">Help</summary>';
        const helpLijst = el('div', 'swhelplijst'); help.appendChild(helpLijst);
        if (kop) { kop.querySelectorAll('.leesregel a').forEach(a => { if (!/index\.html/.test(a.getAttribute('href') || '')) helpLijst.appendChild(a); }); kop.hidden = true; }
        const hoe = blokMet('Hoe het werkt'); if (hoe) { const d = el('details', 'swhelpblok'); d.innerHTML = '<summary>Hoe de pads werken</summary>'; [...hoe.children].filter(x => x.tagName !== 'H2').forEach(x => d.appendChild(x)); helpLijst.appendChild(d); hoe.remove(); }
        const nav = $('body > nav') || $('nav'); if (nav) nav.appendChild(help); else daw.prepend(help);
        document.addEventListener('pointerdown', (e) => { if (help.open && !help.contains(e.target)) help.open = false; });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && help.open) help.open = false; });

        // --- onder de transportbalk: wat er nu klinkt, en de rij instrumenten
        const transport = $('.dawtransport', daw);
        const nubalk = $('#nuBalk'); if (nubalk) { const r = el('div', 'swnurij'); r.appendChild(nubalk); transport.after(r); }
        const instr = el('div', 'swinstrumenten'); instr.innerHTML = '<b class="swkop" title="Elk instrument opent in een eigen venster. Wat je daar opneemt, komt op een pad en op een nieuw spoor">Instrumenten</b>';
        const solo = $('#tvakSolo'); if (solo) { const lab = solo.querySelector('.tlabel'); if (lab) lab.remove(); instr.appendChild(solo); }
        (($('.swnurij', daw)) || transport).after(instr);

        // --- drie kolommen
        const vlak = $('.dawvlak', daw); const bieb = $('.dawbieb', vlak); const tl = $('.dawtijdlijn', vlak);
        const links = el('div', 'swlinks'); const midden = el('div', 'swmidden'); const rechts = el('aside', 'swgekozen');
        vlak.appendChild(links); vlak.appendChild(midden); vlak.appendChild(rechts);

        // links: tabbladen
        const tabs = el('div', 'swtabs'); links.appendChild(tabs);
        const panelen = {};
        const tab = (sleutel, naam, uitleg, inhoud) => {
            const b = el('button', 'swtab', naam); b.title = uitleg; b.dataset.tab = sleutel; tabs.appendChild(b);
            const p = el('div', 'swpaneel'); p.dataset.tab = sleutel; inhoud.forEach(x => x && p.appendChild(x)); links.appendChild(p); panelen[sleutel] = p;
            b.onclick = () => kies(sleutel);
        };
        const kies = (sleutel) => { tabs.querySelectorAll('.swtab').forEach(b => b.classList.toggle('aan', b.dataset.tab === sleutel)); Object.entries(panelen).forEach(([k, p]) => { p.hidden = k !== sleutel; }); try { localStorage.setItem('sw-tab', sleutel); } catch (e) {} };
        const zij = [...document.querySelectorAll('.zijkolom .biebkast')];
        tab('bieb', 'Bibliotheek', 'Geluiden, patronen en melodieën om naar de tijdlijn te slepen', [bieb]);
        tab('pads', 'Pads', 'De zestien pads: opnemen met het rode rondje, afspelen met een klik, slepen naar de tijdlijn', [kast]);
        tab('eigen', 'Eigen', 'Je eigen bewaarde geluiden en projecten', [zij[0]]);
        tab('vrij', 'Vrij', 'Vrije geluiden met een open licentie', [zij[1]]);
        let start = 'bieb'; try { start = localStorage.getItem('sw-tab') || 'bieb'; } catch (e) {}
        kies(panelen[start] ? start : 'bieb');

        // midden: tijdlijn met de muziektheorie eronder
        midden.appendChild(tl); const th = $('.dawtheorie', daw); if (th) midden.appendChild(th);

        // rechts: wat je hebt gekozen
        rechts.innerHTML = '<div class="swgeluidkop"><b class="swkop">Geluid</b><p class="swleeg">Klik een geluid aan op de tijdlijn of bij de pads. Zijn eigen effecten komen hier en worden in het geluid zelf gebakken. Wat op het hele spoor werkt, staat hierboven bij Inserts van het spoor.</p></div>';
        const naarSpoor = el('button', 'mini swnaarspoor', 'Naar een nieuw spoor'); naarSpoor.title = 'Zet het gekozen pad als clip op een nieuw spoor, op de plek van de speelkop'; naarSpoor.hidden = true;
        naarSpoor.onclick = () => { if (typeof gekozen !== 'undefined' && gekozen >= 0) SWT.host.naarSpoor(gekozen); };
        rechts.appendChild(naarSpoor);
        ['#fxbak', '#knipbak'].forEach(s => { const x = $(s); if (x) rechts.appendChild(x); });
        const kijkGekozen = () => {
            const iets = [...rechts.querySelectorAll('#fxbak, #knipbak')].some(x => x.classList.contains('open') && !x.hidden);
            const leeg = rechts.querySelector('.swleeg'); if (leeg.hidden !== iets) leeg.hidden = iets;   // alleen zetten als het verandert, anders ziet de observer zichzelf
            const toon = !!(typeof gekozen !== 'undefined' && gekozen >= 0 && pads[gekozen] && pads[gekozen].buffer); if (naarSpoor.hidden === toon) naarSpoor.hidden = !toon;
        };
        new MutationObserver(kijkGekozen).observe(rechts, { attributes: true, subtree: true, attributeFilter: ['class', 'hidden'] });
        document.addEventListener('click', () => setTimeout(kijkGekozen, 0)); kijkGekozen();

        // onder: het mengpaneel met de uitgang erbij
        const mix = $('.dawmix', daw); const uit = blokMet('Uitgang');
        if (mix && uit) { const d = el('details', 'swuitgang'); d.innerHTML = '<summary title="Compressor en stof op alles wat klinkt">Uitgang: compressor en stof</summary>'; [...uit.children].filter(x => x.tagName !== 'H2').forEach(x => d.appendChild(x)); const tu = $('#tvakUit'); if (tu) { const lab = tu.querySelector('.tlabel'); if (lab) lab.remove(); d.appendChild(tu); } mix.appendChild(d); uit.remove(); }

        // --- de oude delen: in pluginvensters
        const synth = blokMet('Synth'); const pad = ['Meerdere pads', 'Maat', 'Lus', 'Opnemen wat je hoort', 'Willekeurig'].map(blokMet);
        const oudTransport = $('#transport');
        const mtv = ['#tvakMaat', '#tvakLus', '#tvakMix'].map(s => $(s)).filter(Boolean);
        [synth, ...pad, ...mtv].forEach(b => b && parkeer.appendChild(b));
        if (oudTransport) oudTransport.hidden = true;
        blokPlugin('eerstesynth', 'Synth', 'Synth', 'De eerste synth van de studio: een golfvorm of je eigen pad over het klavier, met filter en envelope', () => [synth]);
        blokPlugin('padbank', 'Pads en groepen', 'Pads en groepen', 'Maat en quantize, de padlus, groepen, meerdere pads tegelijk, willekeurig spelen en opnemen wat je hoort', () => [...mtv, ...pad]);

        // --- wat overblijft van de oude pagina: rek en bronnen
        const rek = $('.kast.rek'); if (rek) rek.hidden = true;
        const bronnen = el('details', 'swbronnen'); bronnen.innerHTML = '<summary>Bronnen van de beelden</summary>';
        document.querySelectorAll('.werkvlak .voet, .werkvlak .achtergrondbron').forEach(p => bronnen.appendChild(p));
        daw.after(bronnen);
        const wv = $('.werkvlak'); if (wv) wv.hidden = true;
        return true;
    }

    // ------------------------------------------------------------ naar een spoor
    // Een pad als clip op een nieuw spoor, op de maat waar de speelkop staat.
    SWT.host.naarSpoor = function (j, naam) {
        const D = SWT.daw; if (!D || !pads[j] || !pads[j].buffer) return null;
        const s = D.nieuwSpoor('audio', { naam: naam || pads[j].naam || ('Pad ' + (j + 1)) });
        let tel = 0; try { tel = Math.max(0, Math.floor((D.positie() || 0) / 4) * 4); } catch (e) {}
        const c = D.voegGeluidToe(s.id, j, tel);
        if (SWT.dawHerteken) SWT.dawHerteken();
        SWT.host.hint((pads[j].naam || 'Het geluid') + ' staat op een nieuw spoor, op maat ' + (tel / 4 + 1) + '.');
        return c;
    };
    // wat een plugin opneemt, gaat naar een pad en meteen naar een nieuw spoor
    const oudNaarPad = SWT.host.naarPad;
    SWT.host.naarPad = function (buf, naam, noten, t0, grond) {
        const j = oudNaarPad.call(SWT.host, buf, naam, noten, t0, grond);
        try { SWT.host.naarSpoor(j, naam); } catch (e) { console.warn('naar spoor', e); }
        return j;
    };


    // ------------------------------------------------------------ hoor je iets?
    // Meet tijdens het afspelen of er geluid uit de studio komt, en zegt wat je kunt nakijken.
    SWT.luisterCheck = function (vak, seconden, spoor) {
        const cx = SWT.host.ctx(); const uit = (typeof eindVolume !== 'undefined' && eindVolume) ? eindVolume : SWT.host.uitgang();
        const an = cx.createAnalyser(); an.fftSize = 2048; uit.connect(an);
        const data = new Float32Array(an.fftSize); let piek = 0; const tot = performance.now() + Math.min(4000, Math.max(800, seconden * 1000 + 300));
        const meet = () => {
            an.getFloatTimeDomainData(data); for (let i = 0; i < data.length; i++) piek = Math.max(piek, Math.abs(data[i]));
            if (performance.now() < tot) return requestAnimationFrame(meet);
            try { uit.disconnect(an); } catch (e) {}
            if (!vak) return;
            if (piek > 0.01) vak.textContent = 'Er komt geluid uit de studio. Hoor je toch niks, kijk dan naar het geluid van Windows (rechtsonder bij de klok): staat de juiste uitgang aan, en staat het volume open? Met de MiniFuse moet er een koptelefoon of speaker op de MiniFuse zitten.';
            else if (spoor && spoor.mute) vak.textContent = 'Er komt geen geluid uit: dit spoor staat op stil. Zet de knop M bij het spoor uit.';
            else if (cx.state !== 'running') vak.textContent = 'Het geluid van de browser staat nog uit. Klik nog een keer op Luister; lukt het niet, ververs de pagina met Ctrl+F5.';
            else vak.textContent = 'Er komt geen geluid uit de studio. Kijk of het volume van het spoor en van de Uitgang in het mengpaneel open staat, en of het instrument van dit spoor een klank heeft. Ververs anders de pagina met Ctrl+F5.';
        };
        requestAnimationFrame(meet);
    };

    (function wacht(n) { if (!richtIn() && n < 300) setTimeout(() => wacht(n + 1), 50); })(0);
})();
