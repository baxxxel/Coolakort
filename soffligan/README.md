# Soffligan

Spelhubb för TV och mobil. TV:n visar brädet på `/tv`, mobilerna går med på `/spela` med en kod på fyra bokstäver.

Spel: Våglängd, Plump, Sista kortet (Uno-regler), Tio faser (Phase 10-regler), Finns i sjön, Trappan (Skip-Bo-regler), 500, Gin rummy, Poker, Blackjack, Fyra i rad, Sänka skepp, Vem är det?

## Var allt ligger

- `coolakort.se/tv` och `coolakort.se/spela` är färdigbyggda sidor i repots rot (`/tv`, `/spela`). GitHub Pages visar dem.
- Spelservern körs på Cloudflare. Adressen står i `/spel-server.js` i repots rot.

Ändra aldrig i `/tv` eller `/spela` för hand, de skrivs över av bygget.

## Lägg ut servern

Kräver Node 22 eller senare. Kör i den här mappen:

    npm install
    npx wrangler login
    npm run deploy

`deploy` skriver in adressen i `/spel-server.js`. Checka in och pusha den filen. Behövs bara första gången, eller när `src/` ändras.

## Ändra sidorna

    npm run build

Checka sedan in `web/`, `/tv` och `/spela`.

## Köra helt lokalt

    npm run dev

Öppna `http://<datorns IP-adress>:8787/tv` på TV:n. Alla måste vara på samma wifi.

## Så är koden uppbyggd

- `src/games/` ett spel per fil. Ren logik utan nätverk: `init`, `act`, `view`, `waiting`, `bot`.
- `src/core.ts` rummet: spelare, värd, bottar av och på, dryckesläge.
- `src/worker.ts` Cloudflare Worker och ett Durable Object per rum.
- `web/` TV-vyn (`board.tsx`), mobilvyn (`phone.tsx`) och skärmarna per spel (`games/`).
- `web/audio.ts` spelljud och musik, skapas direkt i TV:ns webbläsare.
- `web/hand.tsx` spelhanden med sortering, lås och egen ordning.
- `test/sim.ts` spelar hela partier med bottar: `npm test`.

Nytt spel: skriv logiken i `src/games/`, lägg till den i `src/games/index.ts` och skärmarna i `web/games/index.ts`.

Nivåerna för dricklek ändras i `LEVELS` i `src/core.ts`. Dryckesreglerna ligger i varje spel som `ctx.drink` och `ctx.give`.
