# 2026, as a music box

A year of public GitHub activity, punched into a paper strip you can crank through a music box. Each commit, pull request, release and fork is a hole. Days with nothing on them stay blank, and play as silence.

**Play it:** https://ronakshishangia.github.io/year-music-box/

[![The strip at 29 December, with the comb reading a run of holes](https://ronakshishangia.github.io/year-music-box/cover.png)](https://ronakshishangia.github.io/year-music-box/)

## Punch your own year

You need Node 20 or later and Python 3 (only for the local web server).

```bash
npm install
npm run collect -- <github-user> 2026 Asia/Kolkata
npm start
```

Then open http://localhost:4173. `collect` reads only public activity. If you're signed in to the GitHub CLI, or set `GITHUB_TOKEN`, it uses that for a higher rate limit.

The three section texts in `site/index.html` are about my year, and `test/strip.test.js` checks them against my data, so change both.

Add a date to the address to open the strip there: `#2026-12-29`.

## How it works

| File | Job |
| --- | --- |
| `scripts/collect.mjs` | GitHub's API to `site/data/year.json` |
| `site/js/strip.js` | Days and holes to positions on the paper. Pure functions |
| `site/js/draw.js` | Draws the strip, the comb and the year ribbon on canvas |
| `site/js/sound.js` | Synthesises the steel tines with Web Audio. No samples |
| `site/js/seal.js` | Fingerprints the data, and reads the seal back from Solana |
| `scripts/seal.mjs` | Writes the fingerprint to Solana devnet |

The site is plain HTML, CSS and JavaScript modules, with no build step and no runtime dependencies.

## The seal

`npm run seal` writes the SHA-256 of `year.json` into a memo on Solana **devnet**. The page fingerprints the file it just played and compares the two. The script makes a throwaway key in `.wallet.json`, which git ignores, and asks you to send it a little free test SOL from [Solana's faucet](https://faucet.solana.com). Never put real funds in it.

A seal proves the file hasn't changed since the sealing time. It doesn't prove the commits themselves are honest, and devnet can be reset, in which case the page says it can't check.

## Tests

```bash
npm test
```

## Credits

Set in [Besley](https://github.com/indestructible-type/Besley) and [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), both under the SIL Open Font License. Code is [MIT](LICENSE).
