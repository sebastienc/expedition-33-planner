# Expedition 33 planner

A phone-first planner for *Clair Obscur: Expedition 33*. Unofficial, for personal use.

## What it does

- **Pictos:** tap once when you find one, again when its Lumina is learned.
- **Builds:** for each party member, set Lumina points and a goal to get 3 Pictos to wear and the Luminas to switch on.
- **Learning:** can favour wearing Pictos whose Lumina you still have to learn.
- Works offline once installed. Data stays on the phone; back it up from **More**.

## How suggestions work

`src/logic/ratings.ts` holds a hand-written rule of thumb for each Picto. `src/logic/suggest.ts` combines them with
the Picto's stats and your Lumina points. It is **not** a damage calculation, and it ignores weapons, skills,
attributes and which character is wearing what. Change a number in `ratings.ts` if a suggestion looks wrong.

Game rules it assumes: a Picto can be worn by one character at a time; a worn Picto's Lumina costs no points;
a learned Lumina can be used by everyone.

## Run it

```bash
npm ci
npm run dev      # on your computer
npm test
npm run build    # static files in dist/
```

## Put it on your phone

Installing needs the app served over HTTPS. Any static host works for `dist/`. For GitHub Pages: make the repo public
(or use a plan that allows Pages on private repos), set **Settings → Pages → Source** to *GitHub Actions*, then run the
**Publish to GitHub Pages** workflow. Open the address in Chrome on Android and choose **Install app**.

## Data

`src/data/pictos.json` is adapted from [picto-builder](https://github.com/fmarlats/picto-builder) by fmarlats
(MIT, see `src/data/LICENSE-picto-builder`). Its entries were compiled from Gamer Guides, whose terms forbid building
products from their database, so check this before publishing the app for others. The data has not been compared
with the game. Game names belong to their owners; no game art is used.

## Not done yet

Reading PlayStation screenshots, weapons, attributes, skills, shared links, damage estimates.
