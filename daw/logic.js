'use strict';
/* De Logic-indeling: zie logic.css. Dit script zet de knoppen voor de panelen in de werkbalk,
   zet de rij met Plugins en Nu klinkt samen, maakt van de mixer een lade, en maakt van elk
   pluginvenster een zwevend, versleepbaar venster dat bovenop komt als je erop klikt. */
(function () {
    const $ = (s, r) => (r || document).querySelector(s);
    const el = (tag, klas, html) => { const e = document.createElement(tag); if (klas) e.className = klas; if (html !== undefined) e.innerHTML = html; return e; };
    const KLEIN = () => window.innerWidth < 900;

    function zet() {
        const daw = $('#daw'); if (!daw || !document.body.classList.contains('swindeling') || document.body.classList.contains('swlogic')) return false;
        if (KLEIN()) return true;   // op een smal scherm blijft de gewone indeling
        document.body.classList.add('swlogic');
        const nav = $('nav.hoofdmenu') || $('body > nav'); const navh = nav ? Math.ceil(nav.getBoundingClientRect().height) : 52; document.documentElement.style.setProperty('--navh', navh + 'px');

        // werkbalk: de rij met Plugins en Nu klinkt onder de transportbalk, de paneelknoppen rechts in de transportbalk
        const tr = $('.dawtransport', daw); const nurij = $('.swnurij', daw); const instr = $('.swinstrumenten', daw);
        const rij2 = el('div', 'swrij2'); if (instr) rij2.appendChild(instr); if (nurij) rij2.appendChild(nurij); tr.after(rij2);
        // Alles stil: één knop die alles stopt wat klinkt; rood zolang er iets klinkt, met in de titel wat dat is
        const stil = el('button', 'swallesstil', '&#9632; Alles stil'); stil.title = 'Stopt alles: tijdlijn, pads, beats, instrumenten, Live Performer, toeval'; if (nurij) nurij.insertBefore(stil, nurij.firstChild); else rij2.appendChild(stil);
        stil.onclick = () => { if (SWT.allesStil) SWT.allesStil(); };
        setInterval(() => { if (!SWT.watKlinkt) return; const w = SWT.watKlinkt(); const aan = w.length > 0; if (stil.classList.contains('aan') !== aan) stil.classList.toggle('aan', aan); const t = aan ? 'Klinkt nu: ' + w.join(', ') + '. Klik om alles te stoppen' : 'Er klinkt niets uit de plugins. Klik om toch alles te stoppen'; if (stil.title !== t) stil.title = t; }, 400);
        const knoppen = el('div', 'swpanelknoppen'); rij2.insertBefore(knoppen, rij2.firstChild);   // linksboven in de tweede rij, zoals in Logic; de transportbalk kan scrollen, daar vielen ze buiten beeld
        const stand = (() => { try { return JSON.parse(localStorage.getItem('swt-logic') || '{}'); } catch (e) { return {}; } })();
        const bewaar = () => { try { localStorage.setItem('swt-logic', JSON.stringify(stand)); } catch (e) {} };
        const toggle = (naam, klasse, aanIsKlasse, titel) => {
            const b = el('button', '', naam); b.title = titel; knoppen.appendChild(b);
            const teken = () => { const heeft = daw.classList.contains(klasse); b.classList.toggle('aan', aanIsKlasse ? heeft : !heeft); };
            b.onclick = () => { daw.classList.toggle(klasse); stand[klasse] = daw.classList.contains(klasse); bewaar(); teken(); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); };
            if (stand[klasse]) daw.classList.add(klasse); teken();
        };
        toggle('Inspecteur', 'zonder-rechts', false, 'De kolom links: de kanaalstroken van het gekozen spoor en de uitgang (inserts, zenden, pan, volume) en het gekozen geluid (I)');
        toggle('Bibliotheek', 'zonder-links', false, 'De kolom rechts: bibliotheek, pads, eigen en vrije geluiden om naar de sporen te slepen (B)');
        toggle('Mixer', 'met-mixer', true, 'Het mengpaneel onderin (X)');
        const mix = $('.dawmix', daw); if (mix && mix.tagName === 'DETAILS') mix.open = true;
        document.addEventListener('keydown', (e) => {
            if ((e.target && e.target.matches && e.target.matches('input,select,textarea')) || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.synthmodal')) return;
            const k = e.key.toLowerCase(); const b = { i: 0, b: 1, x: 2 }[k]; if (b === undefined) return; knoppen.children[b].click();
        });

        // zwevende vensters: plek, naar voren bij klik, verslepen aan de kop
        let teller = 0, voor = 80;
        const plaats = (modal) => {
            if (modal.dataset.geplaatst) return; modal.dataset.geplaatst = '1';
            const kast = modal.firstElementChild; if (!kast) return;
            const n = teller++ % 6; const links = daw.classList.contains('zonder-rechts') ? 40 : 350;
            kast.style.setProperty('--vx', Math.min(links + n * 28, Math.max(20, window.innerWidth - 700)) + 'px'); kast.style.setProperty('--vy', (navh + 60 + n * 28) + 'px');
            kast.style.zIndex = String(++voor);
            modal.addEventListener('mousedown', () => { kast.style.zIndex = String(++voor); }, true);
            const kop = kast.querySelector('.plaatkop') || kast.querySelector('.kop') || kast.firstElementChild;
            if (!kop) return;
            kop.addEventListener('pointerdown', (e) => {
                if (e.button !== 0 || e.target.closest('button,a,input,select')) return;
                const r = kast.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
                const beweeg = (ev) => { kast.style.setProperty('--vx', Math.max(0, Math.min(window.innerWidth - 80, ev.clientX - dx)) + 'px'); kast.style.setProperty('--vy', Math.max(navh, Math.min(window.innerHeight - 40, ev.clientY - dy)) + 'px'); };
                const los = () => { window.removeEventListener('pointermove', beweeg); window.removeEventListener('pointerup', los); };
                window.addEventListener('pointermove', beweeg); window.addEventListener('pointerup', los); e.preventDefault();
            });
        };
        document.querySelectorAll('.synthmodal').forEach(plaats);
        new MutationObserver((ms) => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('synthmodal')) plaats(n); }))).observe(document.body, { childList: true });
        // Stuur je creatie: de voet als venster, via de link in de navigatie; Escape of nog eens klikken sluit
        const creatieLink = document.querySelector('a[href="#creatie"], a.navCreatie');
        const creatieToggle = (aan) => { document.body.classList.toggle('met-creatie', aan === undefined ? undefined : aan); };
        if (creatieLink) creatieLink.addEventListener('click', (e) => { e.preventDefault(); creatieToggle(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('met-creatie')) creatieToggle(false); });
        setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
        return true;
    }
    (function wacht(n) { if (!zet() && n < 300) setTimeout(() => wacht(n + 1), 50); })(0);
})();
