# Idle Heroes Temple Calculator

A small web page for the Harmony guild that works out the materials needed to reach a target temple level. It's plain HTML, CSS and JavaScript, with no frameworks and no build step.

## Use it

Open `index.html` in a browser, or visit the GitHub Pages link once it's published.

Everything you enter is saved in your own browser. Use **Export** to save a backup file, and **Import** to load it again, for example on another device or for a second account.

## Install it

- **Android, Windows, Mac (Chrome or Edge):** open the page and press **Install app**.
- **iPhone or iPad:** open the page in Safari, tap Share, then **Add to Home Screen**.

It also works offline after the first visit.

## Files

| File | What it holds |
|------|---------------|
| `index.html` | The page |
| `style.css` | Look and layout |
| `data.js` | Game data: hero list, temple requirements, level costs |
| `calc.js` | The calculations (copied from the "Temple Calculator V2" Google Sheet) |
| `app.js` | Page behaviour: inputs, saving, export/import, drag to reorder |
| `manifest.webmanifest`, `sw.js`, `install.js` | Installing and offline use |
| `assets/` | Guild emblem and tab icons |

## Updating game data

- **New hero:** add the name to the `heroes` list in `data.js`. Players can also add names themselves in the app.
- **Cost changes:** edit the matching table in `data.js`.
