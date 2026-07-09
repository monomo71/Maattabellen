# Technische specificatie

## Stack
- Frontend: React + Vite + TypeScript
- UI-basis: Tailwind CSS met shadcn/ui-achtige componentstructuur
- Routing: React Router
- API: Express
- Database ORM: Prisma
- Lokale database: SQLite via `DATABASE_URL="file:./dev.db"`
- Productiedatabase: later vastleggen, voorkeur blijft PostgreSQL zoals in het functioneel ontwerp

## Projectstructuur
- `src/` bevat de React frontend.
- `src/pages/` bevat de hoofdschermen.
- `src/components/` bevat gedeelde UI en layout componenten.
- `src/domain/` bevat gedeelde domeintypes.
- `src/lib/` bevat kleine gedeelde helpers.
- `src/services/` bevat tijdelijke servicefuncties die later door API-calls worden vervangen.
- `server/` bevat de eerste Express API.
- `scripts/` bevat lokale database scripts.
- `prisma/schema.prisma` bevat het centrale datamodel.
- `prisma/migrations/` bevat database migraties.
- `doc/` bevat afspraken, bouwvolgorde en technische documentatie.

## Database
Het huidige Prisma schema bevat:
- gebruikers en rollen
- API-configuraties
- importlogs
- producten
- productgroepen
- productsubgroepen
- maatmatrix
- media
- template-instellingen
- gegenereerde assets

## Lokale database tooling
Gebruik:

```bash
DATABASE_URL=file:/Users/maartenschraven/cmr/prisma/dev.db pnpm db:generate
pnpm db:apply
DATABASE_URL=file:/Users/maartenschraven/cmr/prisma/dev.db pnpm db:seed
DATABASE_URL=file:/Users/maartenschraven/cmr/prisma/dev.db pnpm db:studio
```

## Huidige tooling-notitie
Op dit moment werken de volgende Prisma stappen:
- `prisma validate`
- `prisma generate`
- `prisma migrate diff`

De lokale Prisma schema engine geeft nog een lege `Schema engine error` bij:
- `prisma migrate dev`
- `prisma migrate deploy`
- `prisma db push`

De init SQL is daarom al handmatig vastgelegd in `prisma/migrations/20260701163000_init/migration.sql`.
Dit moet opnieuw getest worden zodra de backend/database-laag verder wordt aangesloten.

Praktische workaround voor lokale ontwikkeling:
- `pnpm db:apply` maakt `prisma/dev.db` aan via `sqlite3`.
- `pnpm db:seed` vult de database met Bora XL voorbeelddata.
- Prisma Client kan daarna wel normaal lezen en schrijven.

## API server
Start lokaal:

```bash
DATABASE_URL=file:/Users/maartenschraven/cmr/prisma/dev.db pnpm api:dev
```

Standaard draait de API op:

```text
http://127.0.0.1:8787
```

Beschikbare routes:
- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/dashboard`
- `GET /api/products`
- `GET /api/groups`
- `POST /api/groups/auto-build`
- `GET /api/users`
- `POST /api/users`
- `PUT /api/users/:id`
- `DELETE /api/users/:id`
- `GET /api/exports`
- `POST /api/exports/all`
- `POST /api/exports/:type`
- `DELETE /api/exports/:id`
- `GET /api/settings/api`
- `PUT /api/settings/api`
- `POST /api/settings/api/test`
- `GET /api/settings/template`
- `PUT /api/settings/template`
- `GET /api/settings/export-texts`
- `PUT /api/settings/export-texts/png`
- `PUT /api/settings/export-texts/pdf`
- `POST /api/import/xml/preview`
- `POST /api/import/xml`
- `PUT /api/size-rows/:id`

## Authenticatie
- Frontend heeft een loginpagina op `/login`.
- Na login bewaart de browser een bearer token in localStorage.
- `apiClient.ts` stuurt het token mee via de `Authorization` header.
- De Express API weigert `/api/*` requests zonder geldig token, behalve `/api/auth/login` en `/api/health`.
- Tokens verlopen na 12 uur.
- Wachtwoorden voor nieuwe gebruikers worden opgeslagen met `scrypt`.
- Bestaande lokale dev-gebruiker met `passwordHash = dev-only` kan inloggen met wachtwoord `admin`.
- Logout verwijdert de lokale sessie uit de browser.

## Frontend servicelaag
De frontend gebruikt nu een API-first servicelaag:
- Dashboard, producten, groepen en gebruikers proberen eerst de Express API.
- Als de API niet bereikbaar is, valt de frontend terug op mockdata.
- Instellingen kunnen via de API worden opgeslagen en getest.
- PNG- en PDF-exportteksten kunnen apart via instellingen worden beheerd.
- XML kan via de backend worden gepreviewd en geimporteerd.
- Groepen kunnen automatisch worden opgebouwd uit productdata.
- Gebruikers kunnen worden aangemaakt, aangepast en verwijderd.
- Maatmatrixregels kunnen vanuit het groepen-scherm worden opgeslagen.
- `catalogService.ts` levert producten, groepen, exports, instellingen en gebruikers.
- `apiCatalogService.ts` bevat de API-client functies.
- `xmlImportService.ts` bevat de eerste XML-parser voor importpreview.
- `mockCatalog.ts` bevat representatieve data op basis van het afgesproken datamodel.

Deze laag is bewust geïsoleerd, zodat de frontend tijdens ontwikkeling bruikbaar blijft en we de mockdata stapsgewijs kunnen verwijderen.

## Groepen scherm
Het groepen-scherm werkt als compact beheer-overzicht:
- Boven de tabel staat een zoekveld dat filtert op model, wijdte, kleur en categorie.
- De hoofdtabel toont per modelgroep alleen de titel en kerngegevens zoals subgroepen, kleuren, productregels, maten en ingevulde meetwaarden.
- Subgroepcodes uit de feed, zoals `E`, `G`, `H` en `K`, worden in de UI als schachtwijdte-label getoond, bijvoorbeeld `Schachtwijdte H`.
- Een klik op een groepsrij klapt de groep open.
- In de uitgeklapte detailweergave staan de subgroepen en de maatmatrix waarin meetwaarden per maat kunnen worden ingevuld.
- De maatmatrix blijft per subgroep gekoppeld aan de bestaande API-opslag voor `sizeRows`.
- De maatmatrix bevat per maat deze invulvelden: `Enkel omvang (cm)`, `Extra Stretch enkel (cm)`, `Kuit omvang (cm)`, `Extra stretch kuit (cm)` en `Schachthoogte (cm)`.
- Maatmatrixvelden slaan automatisch op wanneer een invoerveld focus verliest, bijvoorbeeld bij tabben naar het volgende veld of klikken op een ander veld.
- Autosave herlaadt de volledige groep niet na elke veldwijziging, zodat snel tabben door de meetvelden niet wordt onderbroken. De handmatige bewaarknop blijft beschikbaar als expliciete fallback.
- Per productgroep kan een tekening worden geupload via de kolom `Tekening`.
- Na upload verandert de uploadknop in een kleine preview-thumbnail, zodat zichtbaar is dat de tekening aanwezig is.
- De tekening wordt op productgroepniveau opgeslagen en blijft beschikbaar voor latere HTML/PDF/PNG-export.

## Producten scherm
Het producten-scherm ondersteunt navigatie naar de maatmatrix:
- Een klik op een gekoppelde productregel opent `/groups` met de juiste `groupId`, `subgroupId` en maat in de URL.
- Het groepen-scherm klapt die groep automatisch open, scrollt naar de groep en markeert de betreffende subgroep/maatregel.

## Exports
Exports worden per subgroep/schachtwijdte gegenereerd en opgeslagen onder `public/generated/exports`.
- De UI gebruikt standaard een knop om tegelijk `HTML`, `PDF`, `PNG` en `CSV` te genereren.
- De exportlijst heeft een snelle client-side zoekfilter op groep, subgroep, type, bestandsnaam en versie.
- HTML-export: compacte maattabel voor plaatsing onder eigenschappen op de productpagina.
- PDF-export: flyerbasis met meetinstructies, productinformatie en maatwaarden.
- PDF-export wordt visueel opgebouwd als A4-flyer via SVG met embedded Asap en daarna als volledige pagina in PDF geplaatst.
- PDF-layout bevat linksboven logo, rechtsboven `it fits.`, hero met titel en lijntekening, vier meetstapkolommen en daarna de maattabel.
- De PDF hero-titel toont alleen de artikelnaam; schachtwijdte blijft wel in de bestandsnaam en exportmetadata.
- Als er nog geen logo is opgeslagen, gebruikt de PDF tijdelijk een tekstlogo als fallback.
- PNG-export: productimage-basis voor gebruik als productafbeelding, verhouding `940x1250`, met `Asap` als embedded Google Font.
- PNG-export gebruikt tweeregelige kolomheaders voor `Enkel stretch` en `Kuit stretch`.
- De uitleg onder de PNG-tabel vermeldt dat stretchkolommen de uiteindelijke omvang inclusief rek tonen.
- CSV-export: semicolon-gescheiden bestand voor Excel met artikelnummer, productnaam, schachtwijdte en alle meetwaarden per maat.
- De tekstblokken voor PNG en PDF worden opgeslagen in `TemplateSetting.pngTexts` en `TemplateSetting.pdfTexts`.
- `TemplateSetting.pdfTexts` bevat optioneel `step1ImageUrl`, `step2ImageUrl`, `step3ImageUrl` en `step4ImageUrl` als image data-URL.
- PDF-stapafbeeldingen worden via de instellingenpagina geupload en bij export als PDF image XObject opgenomen.
- JPG wordt direct opgenomen; PNG wordt lokaal met `sips` naar JPG geconverteerd voor PDF-embedding.
- PDF-tekstvelden worden als beperkte rich text verwerkt. Ondersteunde tags: `<b>`, `<strong>`, `<br>`, `</br>` en `<p>`.
- Niet-ondersteunde HTML-tags worden gestript voordat de PDF/SVG wordt opgebouwd.
- Vetgedrukte rich text wordt in de SVG-rendering expliciet gezet met `font-weight: 700` en een minimale tekststroke, zodat het na PDF-conversie zichtbaar vet blijft.
- Nieuwe instellingenpagina's:
  - `/settings/png-texts`
  - `/settings/pdf-texts`
- Bestandsnamen bevatten artikelnummer, productnaam en schachtwijdte, bijvoorbeeld `1161012-003__acton__h__maattabel.html`.
- Gegenereerde bestanden worden geregistreerd in `GeneratedAsset` met type, bestandsnaam, publieke URL, versie en subgroepkoppeling.
- Nieuwe exports overschrijven het bestaande bestand met dezelfde bestandsnaam.
- Oude `GeneratedAsset` records worden via `deletedAt` soft-deleted, zodat de lijst schoon blijft maar versienummers blijven doorlopen.
- `GET /api/exports` toont alleen actieve exports (`deletedAt = null`) en filtert naar de nieuwste actieve export per subgroep/type.
- `DELETE /api/exports/:id` zet `deletedAt` en probeert het gekoppelde bestand uit `public/generated/exports` te verwijderen.
- `PUT /api/settings/template` werkt de nieuwste template bij in plaats van steeds een nieuwe lege template-rij te maken, zodat logo opslaan bestaande exportteksten niet overschrijft.

## XML importpreview
Het imports-scherm accepteert XML met productnodes met namen zoals:
- `product`
- `article`
- `artikel`
- `item`

Ondersteunde veldnamen worden case-insensitive gelezen met aliases voor:
- artikelnummer
- modelnaam
- kleur
- schachtwijdte/kuitwijdte
- categorie
- merk
- omschrijving

Wanneer de echte API-feed beschikbaar is, moeten we de aliases aanscherpen op de exacte XML-velden van JJ Footwear.

## JJ Footwear feedmapping
De echte feed is bekeken en heeft deze structuur:

```text
jjfootwear > items > item
```

Gemeten op de ontvangen feed:
- 7.968 itemregels
- 528 unieke `itemcode` waarden
- 176 unieke `webmodel` waarden
- subgroepen worden gegenereerd op basis van model + categorie-afhankelijke wijdtebron

Belangrijke mapping:
- `id` -> `externalId`
- `itemcode` -> `articleNumber`
- `barcode` -> `barcode`
- `sizecode` -> `sizeCode`
- `sizesequence` -> `sizeSequence`
- `price` -> `price`
- `stock` -> `stock`
- `webmodel` -> `modelName`
- `colordescr` -> `color`
- `colorcode` -> `colorCode`
- `productlinedescr` / `productlinecode` -> maattabel-subgroep voor categorie `Laarzen`, bijvoorbeeld `XS-S`, `M/L`, `XL`, `XXL`, `XXXL`
- `width` -> maattabel-subgroep voor categorieen zoals `Schoenen`, `Enkellaarsjes` en `Sneakers`, bijvoorbeeld `G`, `H`, `K`
- `b2ccategory` -> `category`
- `qualitydescr` -> `quality`
- `seasondescr` -> `season`
- `segmentdescr` -> `segment`
- `material` -> `material`
- `heelheight` -> `heelHeight`
- `itemdescr` -> `description`

Belangrijke beslissing:
- `itemcode` is niet uniek, omdat dezelfde code per maat terugkomt.
- `externalId` uit `id` is de primaire importmatch.
- `barcode` wordt als extra unieke match gebruikt wanneer aanwezig.
- Groepering gebruikt `webmodel` als modelnaam.
- Voor categorie `Laarzen` gebruikt groepering `productlinedescr` / `productlinecode` als subgroep/schachtwijdte.
- Voor `Schoenen`, `Enkellaarsjes`, `Sneakers` en overige categorieen gebruikt groepering `width` als subgroep/wijdte.
- Voorbeeld: `Brora` heeft subgroepen `XS-S`, `M/L`, `XL`, `XXL` en `XXXL`; kleuren zoals Zwart, Ocean, Asfalt en Cognac vallen onder dezelfde subgroep wanneer ze dezelfde schachtgroep hebben.
