# Huiswerkplanner

PWA waarmee een basisschoolkind huiswerk plant: het werk wordt automatisch verdeeld over vaste tijdsblokken en na elke dag herberekend. Specificaties staan in [SPECS.md](SPECS.md), het klikbare ontwerp in `ontwerp/`.

MVP: alles staat lokaal in de browser (IndexedDB), zonder backend of login.

## Commando's

```bash
npm install
npm run dev        # ontwikkelen; bereikbaar op het lokale netwerk voor de telefoon
npm test           # planner en acties (vitest)
npm run build      # typecheck + productiebuild in dist/
npm run preview    # productiebuild lokaal bekijken
```

## Indeling

- `src/domain/` planner, acties en datumhulp. Geen React of opslag, dus eenvoudig te testen.
- `src/storage/` opslaglaag (`Repository`) met een IndexedDB-implementatie. Later vervangbaar door een API.
- `src/ui/` React-schermen: week, dag, vakken, instellingen en de formulieren.

## Uitrollen

Statische site: `npm run build` en de map `dist/` op Vercel zetten (framework: Vite). Installeren kan vanaf een HTTPS-adres via "Toevoegen aan startscherm" in Chrome op Android.
