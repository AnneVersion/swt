# Sisters with Transistors

Een muziekstudio in de browser, als ode aan de vrouwen die de elektronische muziek hebben bedacht. De beginpagina (index.html) eert de pioniers; de studio (studio.html) is een DAW met sporen, een mixer en plugins naar hun uitvindingen; plugins.html laat de plugins zien. Niet commercieel, voor iedereen: zie LICENTIE.md.

## Starten

**Online.** Open de site via https, bijvoorbeeld op Codeberg Pages, Netlify of Cloudflare Pages. Alles draait in je eigen browser; er gaat niets naar een server. Microfoon, geluidskaart en midi werken alleen via https.

**Op je eigen computer.** Dubbelklik `start.bat` (of `python start.py`). De server zoekt een vrije poort vanaf 8123 en opent de studio. Openen door op een html-bestand te dubbelklikken werkt niet: een browser laadt dan geen AudioWorklet. Met start.py kun je je opnames ook als bestand in de map opnames\ bewaren, hernoemen en weggooien; online bewaart de browser ze zelf (IndexedDB).

**Publiceren.** Dubbelklik `publiceer.bat`: die maakt de map site\ met alles wat online moet, en niets anders (geen start.py, tests, werklogs of scripts).

## Wat erin zit

- De studio: werkbalk, sporen, inspecteur, bibliotheek, mixer, Inserts per spoor, export als wav en midi.
- Plugins: Midi, Ingang, Stemkast met Leerpad, Keytar, Baslijn, Orkest, Theremin, Tekenmachine, Spijker-sequencer, Kringen, Drone, Echoruimte, Live Performer, Vormers, en de oudere instrumenten Ciani-kast, Gitaarsolo, Woorden, Synth en Pads en groepen. De stand per plugin staat in STATUS.md.
- Lettertypen staan in fonts\ (SIL Open Font License); de site haalt niets bij Google of andere diensten.

Hieronder staat de uitleg van de onderdelen, te beginnen bij de pads van de eerste studio.

## Bediening

- Elk pad heeft linksboven een rood rondje. Klik erop en praat. De microfoon
  gaat de eerste keer vanzelf aan.
- Nog een keer klikken stopt de opname, of de spatiebalk, of een klik op het
  pad zelf. De stilte gaat eraf en het geluid wordt genormaliseerd.
- Tikken op een pad of op zijn toets speelt het af.
- Padtoetsen: `Q W E R`, `A S D F`, `Z X C V`, `1 2 3 4`.
- Vastbakken legt het effect vast in het geluid zelf. Download WAV geeft je
  het bestand.

## Effecten per pad

De knop fx in een pad opent het effectenvenster voor dat pad. Bovenin staan
Afspelen en Herhalen, zodat je hoort wat je doet terwijl je kiest. In het
venster staan de vijftien gewone effecten, de pitchschuif, de tien pioniers met
een korte tekst over wat zij heeft bedacht, de eindjes, en de knoppen voor dit
pad: vastbakken, downloaden, bewaren en wissen. Heb je meerdere pads gekozen
met Ctrl, dan geldt alles wat je kiest voor die pads samen.

## Synth

Het blok Synth heeft een klavier van twee octaven. Spelen kan met de muis, of
met het toetsenbord als je die knop omzet, dan doen de padtoetsen even niets.
Bij Bron kies je een golfvorm of een van je eigen pads: kies je een pad, dan
speel je je eigen stem over het klavier. Verder twee stemmen met zweving en
octaafafstand, een filter met resonantie en een eigen beweging, een envelope
met aanslag, verval, houd en loslaten, een LFO op toonhoogte, filter of volume,
glijden en volume.

## Opnemen wat je hoort

Het blok Opnemen wat je hoort legt alles vast wat uit de uitgang komt: de pads
die je speelt, de lus, het willekeurig spelen, de synth en de klik. Je
microfoon gaat niet mee, die loopt er buitenom, dus je krijgt geen rondzingen.
Tijdens het opnemen loopt de tijd mee. Daarna kun je het beluisteren en
downloaden als stereo WAV.

## Kraakjes

In het blok Uitgang zit een knop die een laagje ruis met tikjes onder alles
legt, zoals een plaat die al vaak is gedraaid. Met de schuif ernaast bepaal je
hoeveel. Het loopt door dezelfde uitgang als de rest, dus het komt mee als je
opneemt wat je hoort.

## Uitgang en compressor

Alles wat je hoort gaat door dezelfde uitgang, met een compressor die de pieken
tegenhoudt zodat een stapel pads niet gaat kraken. In het blok Uitgang staan
drempel, verhouding, knie, aanslag, loslaten en eindvolume, met een meter die
laat zien hoeveel hij op dit moment tegenhoudt.

## Meerdere pads tegelijk

Klik pads aan met Ctrl erbij om er meer te kiezen. In het blok Meerdere pads
vink je een of meer effecten aan en kies je de verdeling: op alle gekozen pads
hetzelfde, willekeurig verdelen, of om de beurt. Met Wisselen bij elke aanslag
pakt elke aanslag een ander effect uit je vinkjes, willekeurig of om de beurt,
terwijl de pads zelf onveranderd blijven.

## Groepen

Zes groepen met een kleur en een naam die je zelf typt, standaard Drums, Bas,
Stem, Sfeer, Gek en Rest. Kies pads en zet ze met een knop in een groep: ze
krijgen een gekleurde balk boven het pad en de naam in de onderregel.

## Effecten stapelen

Zet Stapelen aan in het fx-venster en elke klik legt er een effect bovenop, tot
zes. De keten staat als genummerde blokjes boven de knoppen: klikken zet dat
effect op de plaat, het kruisje haalt hem eruit. Elk effect houdt zijn eigen
knoppen. Effecten die de opname zelf opnieuw opbouwen, zoals Achteruit, Korrels
en Bitkraker, werken alleen als ze vooraan staan.

## Herhalen

De herhaalknop heeft een eigen plaat met knoppen. Ritme kiest het patroon:
gelijk, swing, galop, omgekeerd, wals, clave, stotterend, versnellend,
vertragend of willekeurig. Verder: gat ertussen (negatief laat
de herhalingen overlappen), aantal keer (nul is eindeloos), zachter per keer,
toon per keer, en op de maat. Het ritme volgt de lengte van je opname, niet de
staart van de galm.

## Zwaar geschut

Een eigen rij effecten met stevige knoppen: Synthfilter (de synthketen over je
opname), Bitkraker, Zuur, Stotter, Korrels, Straalmotor, Glans en Muur. Alle
acht hebben een eigen plaat met draaiknoppen.

## De plaat van een effect

Kies je een effect, dan verschijnt in het fx-venster de plaat van dat effect:
metaal met schroeven, de typenaam erop, en bij een pionier de tekening van haar
instrument als zeefdruk. De knoppen zijn draaiknoppen, slepen omhoog of omlaag
draait ze en dubbelklikken zet er een terug op de standaardstand.

In het venster boven de knoppen zie je je opname in grijs en wat het effect
ervan maakt in rood, op dezelfde tijdschaal. Dat is een echte render, dus het
is precies wat je hoort. Draai je aan een knop, dan tekent hij zichzelf opnieuw.
De standen worden per pad bewaard, en Standaardklank zet alles terug.

## Knippen per pad

Elk pad heeft een schaarknop. Die opent een venster met de golfvorm van dat
pad en daarin:

- Twee schuiven voor begin en eind, met de tijd erbij. Wat wegvalt, staat grijs.
- Vier voorstellen: strak, normaal, ruim en alles, elk met de lengte die het
  oplevert. Strak houdt alleen het luide deel over, ruim laat de uitloop staan.
- Een lijst van zes frequentiebanden met per band het gemeten aandeel in
  procenten: gerommel onder 80 Hz, netbrom rond 50 Hz, lage dreun, je stem,
  scherpte, en sis boven 6 kHz. Per band kies je of hij eruit gaat.
- Beluisteren speelt eerst het resultaat, Knippen legt het vast.
- Bijgeluiden weg past de ruisonderdrukking toe op dit pad.
- Hele opname terug haalt de ongesneden opname uit de bibliotheek, dus je kunt
  altijd opnieuw beginnen.

Bij het opnemen zelf worden alleen de stiltes weggesneden en wordt het volume
opgetild. De ongesneden opname gaat naar de bibliotheek.

## Pads

- Klik in de naam en typ, de naam wordt meteen bewaard.
- Terwijl een pad speelt loopt er een streepje over de golfvorm.
- De driehoek speelt het pad af met zijn effect, de ronde pijl laat het
  herhalen tot je hem weer uitzet.
- Het kruisje maakt het pad leeg, het geluid blijft in de bibliotheek.
- Klik een pad om het te kiezen, houd Ctrl ingedrukt om er meer tegelijk te
  kiezen. Een effect, een einde of de pitch komt dan op alle gekozen pads.

## Meegeleverde geluiden

Onderaan in de bibliotheek staan elf geluiden onder het kopje meegeleverd. Zet
er een op een pad en je kunt er meteen mee werken. Ze zijn niet te hernoemen en
niet weg te gooien, want zij horen bij de site.

Het zijn **nagemaakte** geluiden. Er staat geen fragment van de opnames van deze
vrouwen in, dat mag niet en bij Wendy Carlos is het bovendien tegen haar
uitdrukkelijke wens. Elk bestand is met code opgebouwd volgens de techniek die
een van hen bedacht heeft, dus je hoort wat die techniek doet. De uitleg staat
onder elke regel in de bibliotheek, en uitvoeriger in `geluiden/LEESMIJ.md`.

Opnieuw maken, bijvoorbeeld nadat je er een hebt aangepast:

    python geluiden/maak_geluiden.py

## Nog twee mappen

`gereedschap` maakt de houtnerf en het geborstelde metaal van de kast:

    python gereedschap/maak_textuur.py

`test` meet de hele studio na:

    python test/test_studio.py

Die laatste controleert of alle veertien pagina's foutloos laden, of de pads in
het frame passen en overal even hoog zijn, of de meegeleverde geluiden klinken,
of het stilte knippen op de juiste plek snijdt, of de ritmes in de maat blijven,
of alle drieëndertig effecten geluid opleveren, en of er op een telefoon niets
buiten de pagina steekt. Verander je iets aan de studio, draai hem dan even.

## Waar je opnames staan

Werk je via `start.py`, dan komt alles wat je opneemt als wav-bestand in de map
`opnames` naast `index.html`. Die map is de bibliotheek: wat je er zelf in zet,
bijvoorbeeld samples die je hebt gedownload, staat er na verversen gewoon bij.
Hernoemen in de lijst hernoemt het bestand, en Weg verplaatst het naar
`opnames/prullenbak`, dus je raakt niets kwijt.

Draait de server niet, dan bewaart de browser ze zelf en werkt alles door,
alleen zie je de bestanden dan niet op je schijf staan.

## De pioniersbladen

In de map `pioniers` staat per vrouw één pagina: wie zij was, wat zij maakte,
hoe het met de erkenning zat, wat zij zelf zei in interviews (met per
interview de vindplaats), waar zij te vinden is, de plugin, en onderaan de
bronnen. Elke feitelijke bewering heeft een bronnummer; `test/test_bronnen.py`
controleert of elk nummer bestaat. Je komt er via De pioniers in de balk
bovenaan, of via Lees haar verhaal in het effectenvenster als je haar plugin
hebt gekozen. Wat niet zeker is, staat geel gemarkeerd.

`pioniers/index.html` is de overzichtspagina met de intro. De pagina's
`rechtzetting.html` en `verantwoording.html` zijn vervallen; het zijn nu
doorverwijzingen naar de overzichtspagina en kunnen weg zodra er nergens meer
naar gelinkt wordt.

## Foto's van de pioniers

De site zoekt naar `fotos/rockmore.jpg`, `fotos/oram.jpg` en zo verder, en laat
die zien bij de juiste naam. Er zitten er geen bij: foto's van deze vrouwen zijn
bijna allemaal auteursrechtelijk beschermd. In `fotos/LEESMIJ.txt` staat welke
bestandsnamen je nodig hebt en hoe je aan vrij gelicentieerd materiaal komt.

## Bewaren buiten de browser

Je opnames staan in de browser, en een browser bewaart die **per adres**.
http://localhost:8123 en http://localhost:8124 zijn voor de browser twee
verschillende plekken met elk hun eigen opnames. Daarom staat de poort vast op
8123. Mis je oude opnames, start dan met het nummer waarop je toen werkte,
bijvoorbeeld `python start.py 8124`, bewaar daar alles als bestand, en zet het
op 8123 terug.

In de bibliotheek staan twee knoppen: **Alles bewaren als bestand** schrijft de
hele bibliotheek en alle pads weg in één bestand, inclusief effectketen,
knopstanden en herhaalinstellingen. **Terugzetten** leest zo'n bestand weer in.
Doe dat af en toe, dan ben je nooit iets kwijt.

## Bibliotheek

Rechts staat de lijst met alles wat je hebt opgenomen. Die blijft bewaard,
ook als je een pad wist of overschrijft. Per geluid kun je beluisteren, het
op het gekozen pad zetten, hernoemen, als WAV downloaden of weghalen. Staat
er geen pad gekozen, dan komt het op het eerste lege pad.

## Maat en lus

- **Quantize** laat een aangetikt pad wachten tot het eerstvolgende
  rasterpunt. Raster is kwart, achtste, zestiende of achtste triool.
- **Klik** is de metronoom, met accent op elke eerste tel.
- **Lus**: lus starten, opnemen in lus aan, en dan pads meetikken. Elke tik
  komt op het raster te staan en herhaalt vanaf de volgende ronde. Zo stapel
  je laag over laag: eerst de trap, dan de snare, dan de bas. Lengte 1, 2, 4
  of 8 maten. Tempo veranderen schuift bestaande aanslagen mee.

## Effecten

Droog, kermis, raddraai, jodel, voller, meerstemmig, dub, echo, diep, muis,
achteruit, robot, blik, galm, kapot. Daarnaast een pitchschuif van min twaalf
tot plus twaalf halve tonen, die je over elk effect heen kunt leggen.

## De pioniers en hun effect

Tien effecten zijn gebouwd naar de techniek van de tien vrouwen die de
documentaire Sisters with Transistors portretteert. Per naam staat hier wat
zij heeft gedaan, en wat het effect doet.

### Clara Rockmore (1911 tot 1998)
Geschoold violiste, werd de eerste virtuoos op de theremin, het instrument
dat je bespeelt zonder het aan te raken. Zij ontwikkelde de vingerzetting
waarmee je op een instrument zonder toetsen toch zuiver speelt, en
articuleerde met haar andere hand op het volume. Leon Theremin bouwde voor
haar een instrument dat sneller op die volumehand reageerde.

*Effect Rockmore*: je stem wordt vervangen door een theremintoon met vibrato
en een glijder aan het begin. Het volumeverloop van jouw opname stuurt die
toon aan, dus je fraseert met je eigen adem.

### Daphne Oram (1925 tot 2003)
Medeoprichter van de BBC Radiophonic Workshop in 1958. Bedenker van
Oramics: getekend geluid. Zij tekende golfvormen en volumelijnen op
35 mm filmstrook, die door fotocellen werd gelezen en zo klank werd. De
componist tekent, de machine speelt.

*Effect Oram*: er verschijnt een strook waarop je met de muis een lijn
tekent. Links is het begin van je geluid, rechts het eind, hoog is hard en
open, laag is zacht en dof. Die lijn wordt het volume en de filterstand.

### Bebe Barron (1925 tot 2008)
Maakte met Louis Barron de eerste volledig elektronische filmmuziek, voor
Forbidden Planet uit 1956. Zij bouwden circuits, joegen die over hun grens
tot ze doorbrandden, en namen die levensloop op om er daarna op de band
verder mee te werken.

*Effect Barron*: een terugkoppelkring die zichzelf opzweept tot hij
overstuurt, het filter loopt op, en daarna sterft de kring weg.

### Delia Derbyshire (1937 tot 2001)
Werkte bij de BBC Radiophonic Workshop en zette in 1963 de tune van Doctor
Who om in klank, met testoscillatoren, bandsnelheid en met de hand geknipte
en geplakte tapelussen. Elk stukje band werd op lengte gesneden en gemeten.

*Effect Derbyshire*: je geluid wordt in acht stukjes geknipt en op de maat
teruggeplakt, sommige achterstevoren, sommige op dubbele of halve snelheid.

### Éliane Radigue (geboren 1932)
Leerde de musique concrète bij Pierre Schaeffer en Pierre Henry, maakte
eerst stukken met terugkoppeling en werkte daarna jarenlang op de ARP 2500
aan zeer langzame, lange stukken, opgebouwd uit tonen die net naast elkaar
liggen en tegen elkaar aan zweven.

*Effect Radigue*: een stukje uit het midden van je opname wordt uitgerekt tot
een drone van ongeveer zesentwintig seconden, met vier stemmen die minimaal
uit elkaar liggen en heel langzaam op en af zwellen.

### Maryanne Amacher (1938 tot 2009)
Werkte met geluid dat pas in het hoofd van de luisteraar ontstaat. Bij haar
hoogste tonen maakt het oor zelf tonen bij die niet uit de luidsprekers komen.
Daarnaast liet zij gebouwen meetrillen als klankkast, geluid dat je door de
vloer en de muren voelt.

*Effect Amacher*: twee hoge tonen vlak naast elkaar, links en rechts, gestuurd
door jouw volumeverloop, zodat je een derde toon hoort die nergens wordt
gespeeld. Eronder een lage resonantie uit je eigen stem.

### Pauline Oliveros (1932 tot 2016)
Accordeoniste en componist, grondlegger van Deep Listening. Nam op in een
ondergrondse put met een nagalm van tientallen seconden, en ontwikkelde het
Expanded Instrument System, waarin zij met lange bandvertragingen samenspeelde
met wat zij zelf net had gespeeld.

*Effect Oliveros*: twee vertraaglijnen van 4,4 en 6,9 seconden die
terugkoppelen en langzaam zweven, in een grote nagalm.

### Wendy Carlos (geboren 1939)
Maakte met Switched-On Bach in 1968 de Moog wereldberoemd en liet zien dat je
met een monofone synthesizer laag voor laag een heel orkest kunt opbouwen.
Ontwierp eigen stemmingen, schreef filmmuziek, en gebruikte de vocoder voor
zangstemmen.

*Effect Carlos*: een echte kanaalvocoder. Tien filterbanden meten jouw stem en
sturen dezelfde tien banden van een zaagtandtoon aan. Jij vormt de woorden,
de synthesizer geeft de klank. De sisklanken blijven van je eigen stem.

### Laurie Spiegel (geboren 1945)
Computermuziekpionier bij Bell Labs, maker van Music Mouse uit 1986, software
die je muisbewegingen meteen omzet in samenklank binnen een gekozen toonladder.
Haar bewerking van Kepler opent de Voyager Golden Record.

*Effect Spiegel*: je stem wordt vanzelf geharmoniseerd binnen de ladder, als
een gebroken akkoord dat na elkaar inzet.

### Suzanne Ciani (geboren 1946)
Speelde live op de Buchla, met sequencers en geluid dat door de zaal beweegt,
en maakte de elektronische geluiden voor reclame en film, waaronder het openen
en inschenken van een flesje frisdrank.

*Effect Ciani*: het geluid springt in stappen door het stereobeeld en door een
filter, op het raster van de maat, met een plop aan het begin.

## Bestanden

- `index.html`, de hele applicatie in één bestand
- `WERKLOG.md`, wat er wanneer is veranderd en hoe het is getest
- `worklets/recorder-processor.js`, de opnamemodule voor de microfoon
- `worklets/master-processor.js`, de opnamemodule voor de uitgang
- `start.py` en `start.bat`, de kleine webserver

## Zo sluit je aan

1. Geluidskaart (MiniFuse 4) aan de usb. Gitaar op ingang 1 met INST
   ingedrukt. microKORG: audio L/R op ingang 3 en 4, MIDI OUT naar MIDI IN van
   de MiniFuse (en MIDI IN naar MIDI OUT als je de microKORG wilt aansturen).
   OpenTheremin aan een usb-c-poort van de laptop.
2. Dubbelklik `start.bat`: de studio opent op http://localhost:8123/studio.html
   (Chrome of Edge).
3. Menu Plugins, Ingang, Verbind alles. De browser vraagt een keer om de
   microfoon (dat is de geluidskaart) en om midi: klik op Toestaan. Vier
   lampjes laten zien wat er is.
4. Theremin: open de plugin en klik bij OpenTheremin (usb-c) op Verbinden; kies
   de poort van het instrument.
5. Spelen: Spijker-sequencer voor de beat, Baslijn voor de bas, Orkest of de
   Stemkast voor de rest, Ingang voor je gitaar; alles komt via Opnemen naar
   pad op de tijdlijn.

## Plugins

Sinds 1 november 2026 heeft de studio plugins. Elke plugin is een los bestand
in de map `plugins`. Een pluginvenster staat bovenin het scherm; de sporen (tijdlijn) blijven onderin
staan, zodat je altijd ziet wat er in je nummer gebeurt. Sinds 11 november staan ze allemaal in één menu: de knop
Plugins in het vak Spelen: links de instrumenten (maken geluid), rechts de
effecten (vormen geluid), onderaan Aansluiten (Midi). Ook Gitaarsolo, Woorden,
de Ciani-kast, de Synth, Pads en groepen en de Effectenbak staan erin. Rechtstreeks openen kan ook met
`studio.html#midi`, `#stemkast`, `#theremin` of `#tekenmachine`. Het overzicht
staat op `plugins.html`.

- Ingang: je gitaar, je synth of een microfoon via de geluidskaart, met
  versterker, effecten, stemapparaat, Verbind alles en opnemen naar pad.
- Midi: speel de studio met je eigen keyboard of synth, of met een instrument
  dat midi over zijn eigen usb-kabel stuurt (USB-serieel, Web Serial, alleen
  Chrome en Edge; zoals de OpenTheremin V4.5). Kies waar de noten heen
  gaan (automatisch het instrument dat open staat, of een vaste keuze), neem op
  naar de pianorol van een pad of naar een .mid-bestand, en stuur
  programmawissels en draaiknoppen terug naar je synth. De midi blijft aan als
  je het venster sluit.
- Stemkast: een synth met vier stemmen, een vocoder en een arpeggiator. Twee
  oscillatoren en ruis, een filter met envelope, een volume-envelope, twee
  LFO's, vier patches, een modulatie-effect, echo en toonregeling. Zestien
  eigen klanken; je eigen klanken bewaar je in de browser of als bestand.
- Leerpad: dertien lessen naast de Stemkast, die je stap voor stap door je
  eigen synth leiden. Elke stap zegt wat je op je synth doet en laat hetzelfde
  horen op de Stemkast. Via midi ziet het Leerpad wat je doet en gaat het
  vanzelf door.
- Theremin, naar Clara Rockmore: de muis is je hand, met een oefenstand. Een
  echte OpenTheremin (V4.5) speelt dit veld via de usb-c: open Midi, rij
  USB-serieel, kies de snelheid van de firmware (31250 of 115200) en klik op
  Verbinden. Noot, pitchbend (buigbereik instelbaar) en de volumehand komen
  binnen zoals van een keyboard; de klank kan een van de acht golfvormen uit
  de firmware van het instrument zijn.
- Tekenmachine, naar het idee van Daphne Oram: teken toonhoogte, volume en
  klankkleur op stroken.
- Orkest: 52 instrumenten in één plugin, allemaal nagebootst: snaren, toetsen,
  blazers, strijkers, mallets, stemmen, Caribisch (steeldrum, cuatro, tres,
  marimbula, kalimba) en Tibet en Japan (klankschaal, tingsha, gong, dungchen,
  shakuhachi, koto, shamisen, biwa). Klik een instrument, druk op Laat horen,
  speel op het klavier of je keyboard, en neem op naar een pad.
- Baslijn: snel een vette baslijn. Kies een stijl (boogie, pop jaren 80,
  funk, reggae, house, synthwave, rock, walking bass, hiphop), de toonsoort en
  een akkoordenschema; Speel, Variatie, en Naar pad en tijdlijn.
- Echoruimte, naar Pauline Oliveros: drie vertragingslussen. Ingang: de
  microfoon, een toon, of een geluid van je pads (Speel pad). Opnemen naar pad
  zet wat terugkomt op een leeg pad.
- Vormers, naar ShaperBox van Cableguys: teken een curve en laat die in de maat
  van de studio een eigenschap van het geluid sturen. Tien vormers: Volume
  (pompen, gaten, tremolo), Filter, Pan, Breedte (mid/side), Kraak (bits en
  samples), Drive, Ruis, Vloeibaar (flanger), Galm en Tijd (stotteren, halve
  tijd, bandstop). Zet ze als insert op een spoor (of meerdere), of op de
  uitgang voor alles wat je hoort; ze gaan mee in Opnemen wat je hoort. Lengte
  per cyclus van 1/16 tot twee maten, diepte, beginvormen, spiegelen en
  omkeren.
- Live Performer: een looper om muziek te laten ontstaan. Kies een lus van 1
  tot 8 maten, speel (theremin, Orkest, gitaar, microKORG, met effecten) en
  druk op Laag opnemen: de opname begint bij het begin van de lus, duurt één
  lus en loopt dan mee. Laag over laag, elk met volume, pan en effecten. Zet
  toeval-stemmen aan (drone, melodie, pols, altijd in je toonsoort), draai
  aan Kans en Dicht, en vang wat bevalt in een laag. Daarna: alle lagen naar
  sporen en verder arrangeren op de tijdlijn.
- Spijker-sequencer: drumcomputer met stapjes. Begin met een drumstel of een
  djembe, of zet met + Spoor een geluid uit de catalogus (drumstel, djembe,
  percussie) als nieuwe rij. Ritme ... kiest een van de vijfentwintig ritmes
  (drumstel zoals Boogie, Billie Jean-stijl, Motown en Phil Collins-stijl met
  gated drums; djembe zoals Kuku en Soli; Latijns zoals clave en bossa nova);
  een ritme zet de geluiden die het nodig heeft zelf klaar. Elk ritme heeft acht
  patronen en gaat met een knop naar de tijdlijn.

Klinkt er iets dat je niet meer wilt: de knop Alles stil in de werkbalk (links
van Nu klinkt) is rood zolang er iets klinkt, zegt wat dat is, en stopt alles.

Elk instrumentvenster heeft bovenin een donkere balk: "Klinkt via" (rechtstreeks
of door een spoor, met zijn inserts; + Nieuw spoor maakt er een) en "Opnemen
naar spoor" (speel, klik nog eens, en het staat als pad en spoor op de
tijdlijn). Zo gaat elk instrument eenvoudig naar een spoor.

Spelen op een instrument-plugin (Orkest): klik op het klavier, speel op de
letters van je toetsenbord (dezelfde als de synth), of met een midi-keyboard
(plugin Midi, bestemming Orkest of automatisch). Effecten erop: kies in het
venster bij "Klinkt via" een spoor (of een nieuw spoor); wat je speelt gaat
dan door de inserts van dat spoor, zoals in Logic.

Een nieuwe plugin maken: kopieer `plugins/theremin.js`, geef hem een eigen id,
en zet een regel `<script src="plugins/...">` onderaan in studio.html. Praat
met de studio via `host` (de kast, modules, knoppen, uitgang, naar een pad).

Testen: `python test/test_plugins.py` (zet een nep-keyboard in de browser).

## De indeling (Logic)

De studio vult het venster: werkbalk bovenin, de sporen als hoofdvlak, links de
inspecteur met de kanaalstroken van het gekozen spoor en de uitgang, rechts de
bibliotheek met geluiden om naar de sporen te slepen (knoppen Inspecteur en
Bibliotheek linksboven, of de toetsen I en B), de mixer als lade onderin
(Mixer, of X). Plugins openen als
zwevende vensters over de sporen: versleep ze aan de kop, klik om ze naar voren
te halen, trek aan de hoek om ze groter te maken.

In de tweede rij staan vier menu's: Beats (een ritme kiezen, bijvoorbeeld
Boogie of Phil Collins-stijl; de sequencer opent ermee), Instrumenten,
Effecten en Aansluiten (geluidskaart, gitaar, microKORG, OpenTheremin).

Effecten zitten, zoals in Logic, op de kanaalstrook van een spoor. Elke strook
in de mixer en de strook van het gekozen spoor in de inspecteur heeft een vak
Inserts met een keuzelijst "+ Effect": Stapjes (het raster van de sequencer
als effect: volume, filter en pan per stap in de maat, naar Step FX van
Logic) en dertien effecten (EQ, compressor,
filter, vervormer, kraak, echo, galm, chorus, flanger, phaser, tremolo,
breedte, poort) en de Vormers. Een keuze zet het effect op dat spoor, en dus
op elk geluid dat erop staat, en opent zijn knoppen; klik een insert voor de
knoppen, aan/uit, de volgorde en Weg. Doe het bij meer sporen voor meer
sporen; de strook Uitgang zet een effect op alles wat je hoort. Onder de kanaalstrook staat het gekozen
geluid met zijn eigen effecten (die worden in het geluid zelf gebakken).

## De DAW

Sinds 1 november 2026 begint de studio met een DAW: een transportbalk (afspelen,
stoppen, opnemen, lus, metronoom, tempo, toonsoort, raster), een bibliotheek met
je geluiden, patronen en akkoordenschema's, een tijdlijn met sporen, een
mengpaneel (volume, pan, mute, solo, galm, echo, toon, vervorming, meters) en een
notenbewerker met de toonladder en de akkoorden erin.

- Sleep een geluid naar de tijdlijn: het wordt meteen op een muzikale lengte
  gezet (rekken zonder dat de toonhoogte verandert) en valt op de tel.
- Bij een melodiespoor kies je het instrument: de Stemkast (met een klank), een
  Orkest-instrument (alle 52, per groep) of een pad. Elk spoor krijgt zijn eigen
  motor, dus twee sporen kunnen twee verschillende instrumenten spelen.
- Patronen komen uit de Spijker-sequencer (de groepen), melodieën speel je in
  of zet je in de notenbewerker.
- De regel Muziektheorie zegt wat er klinkt: welk akkoord, welke trap in je
  toonsoort, en wat dat betekent.
- Spatie speelt en stopt, Delete haalt een clip weg, Ctrl+D kopieert, Shift
  slepen over de maatbalk maakt een lus.
- Bewaar en Open voor je nummer als bestand, Wav en Midi om te exporteren.

Hoe het project in elkaar zit en hoe het naar Logic kan: zie plugins/LEESMIJ.md.
