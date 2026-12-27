# Plugins en DAW: hoe het project in elkaar zit

## Mappen

    studio.html            de studio: pads, groepen, effecten (de oude kern)
    index.html             de startpagina, over de pioniers
    plugins.html           overzicht van alle plugins
    daw/
      motor.js             de DAW zonder scherm: project, sporen, klok, export
      paneel.js            het scherm van de DAW: transport, tijdlijn, mengpaneel, notenbewerker
      daw.css
    plugins/
      kern/                wat alle plugins delen
        host.js            aanmelden, de kast, midi-motor, naar een pad
        theorie.js         muziektheorie: toonladders, akkoorden, trappen, uitleg (geen scherm)
        improvisator.js    melodieën in zinnen (geen scherm)
        plugins.css
      midi/                elke plugin een eigen map met plugin.json
      stemkast/            plugin.js en leerpad.js
      theremin/
      tekenmachine/
      spijker/             de Spijker-sequencer
    test/test_plugins.py   45 metingen, met een nep-keyboard

Elke plugin heeft een `plugin.json` met id, naam, soort, uitleg, bestanden en wat hij
nodig heeft uit `kern/`.

## Regel: geluid en scherm apart

Nieuwe code houdt de klankmotor (rekenwerk en geluid) gescheiden van het scherm.
De DAW is zo gebouwd (motor.js en paneel.js), en theorie.js en improvisator.js
hebben helemaal geen scherm. De Stemkast, Theremin en Tekenmachine hebben motor
en scherm nog in één bestand; die worden nog gesplitst.

## Naar Logic Pro en andere DAW's

Logic laadt alleen Audio Units (AU). Een plugin uit de browser kan dat niet
rechtstreeks. Twee routes, allebei met het scherm als webpagina:

1. Elementary Audio: de klankmotor blijft JavaScript, JUCE is de schil die er
   een AU en VST3 van maakt. Ligt het dichtst bij deze code.
2. JUCE 8: de klankmotor in C++, het scherm als webpagina in de plugin.

Een AU bouw je op een Mac met Xcode. Om hem te delen moet hij ondertekend worden
met een betaald Apple-ontwikkelaarsaccount. Licentie van JUCE nog nakijken.
Voor andere webprogramma's is er de open standaard Web Audio Modules (WAM 2.0).
