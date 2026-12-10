# Huiswerkplanner: specificaties (v1)

Een app voor basisschoolkinderen om huiswerk te plannen. Het huiswerk wordt automatisch verdeeld over vooraf ingestelde tijdsblokken, zodat het op tijd af is. Het kind registreert na elke dag wat er gedaan is, waarna de planning wordt herberekend. Ouders zien dezelfde inzichten in een ouderportaal.

Ontwerpschets (klikbaar): `ontwerp/huiswerkplanner-ontwerp.html`

## Gebruikers en rechten

**MVP (lokaal, één toestel)**
- Geen accounts, geen login en geen koppelcode. Alle data staat in de browser van het toestel.
- De MVP is alleen een kind-app. Er is geen ouderweergave, geen schakelaar Kind/Ouder en geen pincode. Het kind (eventueel samen met een ouder) beheert vakken, weekrooster, huiswerk, annuleringen en achterstand zelf in de app, via een scherm "Instellingen".
- Eén profiel per toestel. Meerdere profielen op één toestel zijn niet nodig voor de MVP, maar het datamodel houdt een kind-id aan zodat dat later kan.
- Een ouder met een eigen toestel ziet de data van het kind pas na de versie met database en het ouderportaal.

**Na de MVP (database)**
- **Ouder**: logt in met een Google-account en beheert meerdere kinderen.
- **Kind**: heeft geen account. Het toestel wordt één keer gekoppeld met een koppelcode of QR-code en blijft daarna ingelogd als dat kindprofiel.

**Rechten (beide fases)**: ouder en kind mogen hetzelfde (huiswerk toevoegen, voortgang invullen, blokken annuleren, vakken en rooster beheren). Geen activiteitenlog.
- **Taal**: Nederlands.

## Platform en techniek

- Eén PWA voor Android (tablet en telefoon), met een kind-weergave en een ouderweergave op basis van rol. Later uit te breiden naar iOS of een native app.
- Frontend: Vite, React, TypeScript, `vite-plugin-pwa`.
- **MVP-opslag**: IndexedDB in de browser (via een klein hulpbibliotheekje zoals `idb`). Geen backend en geen database. De app vraagt `navigator.storage.persist()` zodat Android de data niet zomaar opruimt.
- **Back-up**: in het scherm Instellingen een knop "Back-up maken" (download als JSON-bestand) en "Back-up terugzetten", als vangnet tegen verlies van browsergegevens.
- **Opslaglaag**: alle lezen en schrijven gaat via één dunne laag (een repository met functies als `getItems()` en `saveProgress()`). De MVP praat met IndexedDB. Later vervangen we die laag door een API naar de database, zonder de schermen of de planner aan te passen.
- **Hosting (MVP)**: de PWA is een statische site op Vercel (HTTPS, installeerbaar op het beginscherm). Tijdens de ontwikkeling draait Vite op de laptop en test je op de telefoon via het lokale netwerk.
- **Later (database)**: Fastify-API (Node, TypeScript) met Google OIDC voor de ouder en koppelcode voor kind-toestellen, en MongoDB Atlas M0 (gratis) als gedeelde opslag. De VPS blijft hier een optie voor de API.
- De planner is een pure TypeScript-functie, los van het framework, zodat hij makkelijk te testen en later te hergebruiken is.

## Domein

- **Vak**: per kind aangemaakt, met een naam en een icoon of emoji. Vakken worden onderscheiden door een icoon, niet door kleur.
- **Huiswerkitem**:
  - vak
  - optionele omschrijving
  - deadline (verplicht, eigen datum per item)
  - type: **maken** of **leren** (toets)
  - aantal eenheden: opdrachten of pagina's (de eenheid is te kiezen)
  - voortgang: aantal eenheden gedaan
  - bij leren: aantal oefensessies per week
- **Tijdsblok**: een terugkerend weekrooster met dag, starttijd en duur. Een blok kan voor één datum geannuleerd worden (verjaardag, verplichting) en er kunnen extra blokken worden toegevoegd. Geen herinneringen in v1.

## Planner (v1)

Bewust een indicatie, geen perfecte schatting.

- Elke eenheid telt even zwaar, ongeacht vak of type. Er zijn geen minuten per opdracht.
- Het open werk van een item wordt evenredig met de lengte van de beschikbare blokken verdeeld, afgerond op hele eenheden. Het laatste blok krijgt de rest.
- Items worden ingedeeld op volgorde van deadline en nooit voorbij de deadline.
- **Maken**: alle blokken tot en met de deadline.
- **Leren**: de deadline is de toetsdatum. Blokken tot de dag vóór de toets. Per week worden zoveel blokken gekozen als de oefenfrequentie aangeeft, gelijkmatig gespreid. De laatste sessie vóór de toets is "herhalen".
- **Achterstand**: wat niet af is schuift mee naar de volgende blokken via herberekening. Maken-werk na de deadline wordt ingepland volgens "Achterstand en nieuw huiswerk" hieronder.
- **Onhaalbaar**: is er geen blok meer vóór de deadline, dan krijgt het item een zichtbare waarschuwing voor kind en ouder. De ouder kan een extra blok toevoegen. De app verplaatst de deadline nooit zelf.

## Achterstand en nieuw huiswerk

Wat gebeurt er als werk na de deadline niet af is, of als er nieuw huiswerk voor hetzelfde vak bijkomt.

**Niet-afgerond werk na de deadline**
- **Maken**: het item blijft open met het label "Nog te doen" (neutrale toon, geen "te laat") en behoudt de oorspronkelijke deadline in beeld. Het sluit pas als het af is, of als kind of ouder het laat vervallen ("Niet meer nodig") of een nieuwe deadline geeft.
- **Leren**: het item sluit automatisch de dag na de toetsdatum als "Toets geweest". Wat toen nog open stond vervalt en wordt niet ingehaald. Gedaan en gemist blijven in de historie en zijn zichtbaar voor de ouder.

**Inplannen van achterstand**
- Achterstand krijgt een tijdelijke inhaaldeadline: de tweede komende beschikbare blok. Het werk wordt verdeeld over die twee blokken, vóór alle ander werk (de verlopen deadline staat vooraan in de volgorde).
- Is dat te veel voor twee blokken, dan blijft het zichtbaar. De app past de planning niet stilletjes elders aan.
- Geeft kind of ouder een nieuwe deadline, dan vervangt die de inhaaldeadline en wordt het item weer normaal verdeeld.
- In de blokken staat achterstand als gewone taak met het label "inhalen".
- Nieuw huiswerk wordt daarna ingepland in de resterende ruimte.

**Nieuw huiswerk bij hetzelfde vak**
- Het is altijd een nieuw, los item. Er is geen beperking tot één open item per vak.
- Een bestaand item mag worden aangepast (aantal eenheden of deadline), voor het geval de juf iets uitbreidt.
- De voortgangsbalk per vak telt alle zichtbare items van dat vak samen, zie "Voortgangsbalk per vak" bij Schermen.

**Zichtbaarheid van achterstand**
- Vakkenoverzicht: het item staat bovenaan in zijn vak met "Nog te doen" en de oorspronkelijke deadline.
- Weekoverzicht en dagdetail: het ingehaalde werk staat als gewone taak met "inhalen".
- MVP: de knoppen "Nieuwe deadline" en "Niet meer nodig" staan bij het item zelf in het vakkenoverzicht, voor het kind.
- Ouderportaal (na de MVP): een eigen kopje "Achterstand" met per kind de openstaande, verlopen items en dezelfde knoppen.

## Dag afsluiten en herberekenen

- Het kind sluit een dag af met "Klaar voor vandaag". Per geplande taak vult het in hoeveel er gedaan is. 0 mag, ook "niks gedaan".
- Pas na afsluiten wordt de planning herberekend.
- Een niet-afgesloten dag blijft open. De volgende keer verschijnt bovenaan "Sluit gisteren nog af" en daarna wordt herberekend. De app neemt nooit automatisch aan dat iets af is.
- Een geannuleerd of hersteld blok triggert direct een herberekening.

## Schermen

- **Weekoverzicht** (maandag t/m zondag, bladeren tussen weken): per dag een samenvatting per vak (icoon + aantal), de tijdsblokken en deadlines. Een klik opent de dagdetails.
- **Dagdetail**: per blok de taken met type (leren/maken), deadline en aantal eenheden, plus blok annuleren of herstellen en "Klaar voor vandaag".
- **Voortgangsbalk per vak**: één balk per vak, opgedeeld in segmenten per open item op volgorde van deadline. Elk segment is zo breed als het aantal eenheden van dat item (met een minimumbreedte) en gevuld voor het gedane deel. Onder elk segment staat de deadline (bijv. "vr 20 nov"). Achterstand staat links, heeft het label "Nog te doen" en een donkere rand, zonder rood of waarschuwingskleur. Naast de vaknaam staat de totaaltelling (bijv. 14/30). Bij meer dan 4 items op één vak worden de labels onder de segmenten weggelaten en staan ze alleen in de lijst eronder.
- **Itemlijst onder de vakbalk**: per item een kleinere balk, de deadline, het type (leren of maken) en het aantal eenheden. Een maken-item blijft zichtbaar tot het af is of de deadline voorbij is, een leren-item tot de toets geweest is.
- **Instellingen (MVP)**: vakken beheren, weekrooster beheren (herhaling en extra blokken), geannuleerde blokken herstellen, back-up maken en terugzetten.
- **Ouderportaal (na de MVP)**: voortgang per kind, waarschuwingen, achterstand met "Nieuwe deadline" en "Niet meer nodig", weekrooster, geannuleerde blokken met herstellen, koppelcode voor een kind-apparaat.

## Huisstijl

- Beige achtergrond, witte kaarten, zwarte tekst, zachte pastel-lila voor knoppen en voortgangsbalken.
- Tekst op lila vlakken is zwart (leesbaarheid). Lila tekst op lichte vlakken gebruikt een donkerdere tint.
- Grote tikvlakken (minimaal 48 px), afgeronde vormen, rond lettertype (Nunito).

## Buiten v1

- Herinneringen of notificaties.
- Zelflerende tijdsinschatting (data wordt wel vastgelegd via de voortgang).
- Gewichten per vak.
- iOS-app of native app.
- Kind met eigen Google-account.
- Google-login, koppelcode, MongoDB en synchronisatie tussen toestellen (komen na de MVP).

## Volgende stappen

1. Projectopzet: Vite + React + TypeScript + PWA, met datamodel en opslaglaag (IndexedDB).
2. Planner als losse, geteste TypeScript-module.
3. Schermen uit het ontwerp implementeren (kind-app), plus een scherm Instellingen met vakken, rooster en back-up/terugzetten.
4. Uitrollen op Vercel en installeren op de tablet of telefoon.
5. Na de MVP: Fastify-API, Google-login, koppelcode, MongoDB achter dezelfde opslaglaag en het ouderportaal.
