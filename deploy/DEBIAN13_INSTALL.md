# Debian 13 installatiehandleiding

Dit project draait als een Node.js applicatie met een aparte Express API en een Vite frontend.

## Wat moet er op de server draaien

- Node.js 22 of nieuwer
- Nginx als reverse proxy
- SQLite als databasebestand via Prisma

Niet nodig:

- PHP
- MySQL
- PostgreSQL
- aparte database-server

De database zit in een SQLite-bestand op de server. Dat is voldoende voor deze installatie.

Een deel van de huidige FootFellas-instellingen en productdata wordt nog in de browser opgeslagen via localStorage/IndexedDB. Dat is per browserprofiel en hoort niet bij de serverdatabase.

## Server-eisen

- Debian 13
- 2 GB RAM minimum, 4 GB is praktischer
- 10 GB schijfruimte minimum, meer als je veel PDF-exports en uploads bewaart
- een domeinnaam is sterk aan te raden

## Installatie in het kort

1. Installeer basispakketten.
2. Plaats de code op de server.
3. Draai het setup-script.
4. Maak een eerste admin-gebruiker aan.
5. Controleer Nginx en de API-service.

## Stap voor stap

### 1. Installeer de basispakketten

```bash
sudo apt update
sudo apt install -y curl ca-certificates git nginx sqlite3 build-essential
```

### 2. Installeer Node.js 22

Als Node nog niet aanwezig is, laat het setup-script NodeSource gebruiken. Handmatig kan ook:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

### 3. Zet de code op de server

Kloon de repository bijvoorbeeld naar `/opt/footfellas`.

```bash
sudo mkdir -p /opt/footfellas
sudo chown "$USER":"$USER" /opt/footfellas
git clone <repo-url> /opt/footfellas
cd /opt/footfellas
```

### 4. Draai het setup-script

Geef de publieke URL mee zoals die straks in de browser gebruikt wordt.

```bash
sudo PUBLIC_URL=http://footfellas.example.com bash deploy/debian13-setup.sh
```

Het script doet daarna dit:

- installeert dependencies
- draait Prisma migrations
- bouwt de frontend
- maakt een systemd-service voor de API
- zet een Nginx-site klaar
- vraagt om de eerste admin-gebruiker

Gebruik je later HTTPS, dan voeg je daar nog een certificaatlaag bovenop en pas je `WEB_ORIGIN` aan naar de https-variant van je domein.

### 5. Log in

Ga naar de publieke URL en log in met de admin die je tijdens de installatie hebt aangemaakt.

## Belangrijke environment-waarden

De setup schrijft deze waarden naar `/etc/footfellas/footfellas.env`:

- `DATABASE_URL`
- `API_PORT`
- `WEB_ORIGIN`
- `APP_SECRET`

Als je later het publieke domein wijzigt, moet je `WEB_ORIGIN` ook aanpassen en Nginx herladen.

## Servicebeheer

API-service status:

```bash
sudo systemctl status footfellas-api
```

Logs volgen:

```bash
sudo journalctl -u footfellas-api -f
```

Nginx herladen na een configwijziging:

```bash
sudo systemctl reload nginx
```

## Back-up

Maak in elk geval een back-up van:

- het SQLite-bestand uit `DATABASE_URL`
- de map `public/generated`

De browser-opslag voor sommige onderdelen van de huidige FootFellas-frontend staat per browserprofiel in IndexedDB/localStorage. Dat hoort niet bij de server-back-up.

## TLS

Voor productie is HTTPS aan te raden. Dat kun je na de basisinstallatie toevoegen met bijvoorbeeld Certbot en een geldig certificaat voor je domein.
