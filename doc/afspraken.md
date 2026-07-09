# Afspraken - jjfootwear Maattabel Systeem

## Doel
Een intern beheersysteem voor `jjfootwear.com` waarmee productdata uit een XML/API worden ingelezen, producten worden gegroepeerd, maattabellen worden beheerd en per productgroep automatisch `HTML`, `PDF`, `PNG` en `CSV` worden gegenereerd.

## Hoofddoel
- Producten importeren uit een externe XML/API.
- Producten groeperen op `modelnaam`.
- Binnen een model subgroepen maken op `kuitwijdte / schachtwijdte`.
- Per subgroep maten beheren.
- Output genereren als `HTML`, `PDF`, `PNG` en `CSV`.
- Adminbeheer bieden voor API, gebruikers, logo en media.

## Groeperingslogica
### Niveau 1: modelgroep
Alle producten met dezelfde modelnaam vallen onder dezelfde hoofdgroep.

### Niveau 2: subgroep
Binnen een modelgroep worden subgroepen gemaakt op basis van `schachtwijdte / kuitwijdte`.

### Niveau 3: kleur
Alle kleuren binnen dezelfde modelnaam en schachtwijdte horen bij dezelfde subgroep.

### Maten
De maatset hoort bij de subgroep, niet bij de kleur.

### Feedregel voor subgroepen
- Bij categorie `Laarzen` komt de subgroep uit `productlinecode/productlinedescr`.
- Bij `Schoenen`, `Enkellaarsjes`, `Sneakers` en overige categorieen komt de subgroep uit `width`.

## Voorbeeld
- Modelnaam: `Bora XL`
- Subgroep: `XL schacht`
- Kleuren: meerdere varianten binnen die subgroep
- Maten: `36 t/m 44`
- Resultaat: één maattabel voor alle kleuren binnen die subgroep

## Scope
### In scope
- XML import via API
- API-instellingen beheren
- Producten tonen in een admin tabel
- Groepen maken op modelnaam
- Subgroepen maken op schacht-/kuitwijdte
- Maten invoeren per subgroep
- HTML genereren
- PDF genereren
- PNG genereren
- Logo uploaden voor PDF
- Gebruikersbeheer
- Productfoto’s of tekeningen uploaden
- Extra velden uit API opslaan en tonen

### Niet direct in scope voor MVP
- Volledige webshop-integratie met klantweergave
- Automatische AI-herkenning van groepen
- Complexe versiegeschiedenis
- Meertalige output
- Bulk OCR of slimme parsing van ongestructureerde data

## Gebruikersrollen
### Login en sessie
- Het beheersysteem heeft een loginpagina.
- Zonder geldige sessie wordt de gebruiker naar `/login` gestuurd.
- In de header staat een uitlogknop.
- API-routes onder `/api` vereisen een bearer token, met uitzondering van login en healthcheck.
- Lokale dev-login: `admin@jjfootwear.com` met wachtwoord `admin`.

### Admin
- Alles beheren
- Gebruikers aanmaken, wijzigen, verwijderen
- API configureren
- Logo uploaden
- Producten en groepen beheren
- Exports genereren

### Editor
- Producten bekijken
- Groepen en subgroepen beheren
- Maten invoeren
- Media toevoegen
- Exports genereren

### Viewer
- Alleen bekijken
- Geen bewerkingen

## Hoofdmodules
### Dashboard
- Aantal producten
- Aantal modelgroepen
- Aantal subgroepen
- Laatste importdatum
- Fouten of ontbrekende data
- Exportstatus

### Producten
- Modelnaam
- Kleur
- Schachtwijdte/kuitwijdte
- Artikelnummer
- Categorie
- Extra API-velden
- Gekoppelde groep/subgroep
- Media-status

### Groepen
- Modelgroepen beheren
- Producten koppelen
- Status tonen van volledigheid

### Subgroepen
- Kleuren binnen een groep beheren
- Maatgegevens beheren
- Extra productgegevens tonen
- Media tonen
- Outputbestanden tonen

### Maatmatrix
- Standaard maten `36` t/m `44`
- Per maat extra waarden mogelijk zoals voetlengte, schachtomtrek en schachthoogte
- Maatset kopieerbaar naar andere subgroepen

### Outputgenerator
- HTML
- PDF
- PNG
- CSV
- Logo, productnaam, maten, kleuren, extra velden en afbeelding opnemen
- HTML-export is goedgekeurd als compacte tabel voor de productpagina en wordt niet aangepast zonder expliciete opdracht.
- Op de exports-pagina wordt standaard met een knop tegelijk `HTML`, `PDF`, `PNG` en `CSV` gegenereerd, omdat deze altijd samen nodig zijn.
- De exportlijst heeft een snelle zoekfilter op productgroep, subgroep, type, bestandsnaam en versie.
- Nieuwe exports mogen bestaande bestanden overschrijven.
- De exportlijst toont alleen de nieuwste actieve export per subgroep en type.
- Oude exportrecords worden soft-deleted zodat het versienummer blijft doorlopen.
- Exports kunnen handmatig uit de lijst worden verwijderd via een prullenbakactie.
- PNG-export gebruikt verhouding `940x1250` en lettertype `Asap`.
- CSV-export is bedoeld voor controle en verdere verwerking in Excel.
- PNG-kolomheaders tonen stretch over twee regels: `Enkel stretch` en `Kuit stretch`.
- In PNG/PDF betekent een stretchwaarde de uiteindelijke maat inclusief rek. Voorbeeld: meetwaarde 30 cm met 2 cm rek wordt als 32 cm getoond, niet als waarde die de klant zelf nog moet optellen.
- PNG- en PDF-teksten moeten apart beheerbaar zijn via instellingen.
- Bij PDF-teksten kunnen per meetstap 1 t/m 4 afbeeldingen worden geupload.
- Deze stapafbeeldingen worden gebruikt op nieuwe PDF-exports bij de meetuitleg.
- PDF-tekstvelden ondersteunen beperkte HTML-opmaak: `<b>`, `<strong>`, `<br>`, `</br>` en `<p>`.
- Deze HTML-tags worden alleen gebruikt voor vetgedrukte tekst en regelverdeling, niet voor vrije styling/CSS.
- PDF-layout:
  - linksboven logo
  - rechtsboven slogan `it fits.`
  - links subkop `JJ Footwear Maattabel`
  - grote kop met alleen artikelnaam
  - rechts lijntekening van het artikel
  - vier kolommen met bovenaan afbeeldingen en daaronder de meetstapteksten
  - daaronder de maattabel
  - lettertype Asap
  - tekst in zwart met huisstijlkleur `#d12d6b` als accentkleur

### Admin instellingen
- API URL
- API key
- Importinstellingen
- Logo upload
- PDF-layout
- Header/footer
- PNG teksten
- PDF teksten
- Typografie en kleuren

### Gebruikersbeheer
- Gebruikers aanmaken
- Gebruikers wijzigen
- Gebruikers verwijderen
- Rollen toekennen
- Toegang uitschakelen

### Mediabeheer
- Logo upload
- Productafbeelding upload
- Tekeningen uploaden
- Sortering van media

## Datamodel op hoofdlijnen
### User
- id
- name
- email
- passwordHash
- role
- active
- createdAt
- updatedAt

### ApiConfig
- id
- name
- baseUrl
- apiKey
- active
- lastSyncAt
- createdAt
- updatedAt

### Product
- id
- externalId
- articleNumber
- modelName
- color
- shaftWidth
- category
- brand
- description
- rawXmlData
- createdAt
- updatedAt

### ProductGroup
- id
- modelName
- slug
- title
- createdAt
- updatedAt

### ProductSubGroup
- id
- groupId
- shaftWidth
- title
- notes
- createdAt
- updatedAt

### SizeMatrix
- id
- subgroupId
- size
- ankleCircumference: Enkel omvang in cm
- ankleStretch: Extra Stretch enkel in cm
- calfCircumference: Kuit omvang in cm
- calfStretch: Extra stretch kuit in cm
- shaftHeight: Schachthoogte in cm
- notes
- sortOrder

### ProductMedia
- id
- productId
- subgroupId
- type
- fileUrl
- caption
- sortOrder

### TemplateSetting
- id
- logoUrl
- headerText
- footerText
- pngTexts
- pdfTexts
- colors
- typography
- createdAt
- updatedAt

### GeneratedAsset
- id
- subgroupId
- type (`html`, `pdf`, `png`)
- fileUrl
- version
- generatedAt
- deletedAt

## XML/API import
### Input
- API URL
- API key

### Proces
1. Systeem haalt XML op.
2. XML wordt gevalideerd.
3. Producten worden geparsed.
4. Producten worden opgeslagen of bijgewerkt.
5. Dubbele records worden voorkomen op `externalId` of artikelnummer.
6. Ontbrekende velden worden gelogd.
7. Importstatus wordt bijgewerkt.

### Resultaat
- Actuele productlijst
- Importlog
- Synchronisatie tussen externe API en interne database

## PDF/HTML/PNG output
### HTML
Wordt gebruikt als basisdocument voor preview en als bron voor PDF/PNG.

### PDF
Geschikt voor print, distributie en productinformatie.

### PNG
Geschikt voor preview, snelle visual en thumbnailgebruik.

### Output bevat minimaal
- Logo
- Modelnaam
- Schachtwijdte
- Kleuren
- Maatmatrix
- Extra productvelden
- Optionele afbeelding

## UI/UX richtlijnen
- React
- Vite
- shadcn/ui
- Linkerzijbalk
- Bovenste header
- Zakelijke, functionele, tabelgerichte interface

## Belangrijke beslispunten
- Welke velden exact uit de XML komen
- Hoe modelnaam technisch wordt genoemd
- Hoe schachtwijdte exact wordt opgeslagen
- Welke maatsets standaard zijn
- Hoe de PDF eruit moet zien
- Waar uploads worden opgeslagen
- Of groepen handmatig, automatisch of beide worden beheerd
