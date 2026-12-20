<div align="center">
  <a href="https://hopferry.github.io/wikistrip/"><img src="docs/assets/192.png" width="80" alt="An open book with a mountain and a rising sun"></a>
  <h1>Wikistrip</h1>
  <p><strong>1,840 reference entries in your pocket. One 1.33 MB download.</strong></p>
  <p><a href="https://hopferry.github.io/wikistrip/"><strong>Open Wikistrip ↗</strong></a> &nbsp; · &nbsp; <a href="#take-it-offline">Install on your phone</a> &nbsp; · &nbsp; <a href="imports/records">Browse the data</a> &nbsp; · &nbsp; <a href="SOURCES.md">Sources</a></p>
  <a href="https://hopferry.github.io/wikistrip/"><img src="docs/assets/lake.webp" width="100%" alt="An alpine lake, pine trees and a cabin below snowy peaks"></a>
</div>

## When the signal drops

How long will food keep during a power cut? What should you do if you lose the trail? Wikistrip keeps original, searchable source text on your phone. Each entry shows who published it and how it can be reused. Bookmark the ones you want close at hand.

<p align="center">
  <img src="preview/library.png" width="31%" alt="The illustrated library and one-button download">
  &nbsp;
  <img src="preview/search.png" width="31%" alt="Offline Spanish phrasebook">
  &nbsp;
  <img src="preview/reader.png" width="31%" alt="Contributor credit and directions in Spanish in dark mode">
</p>

## Take it offline

1. Open **[hopferry.github.io/wikistrip](https://hopferry.github.io/wikistrip/)** while connected.
2. Add it to your home screen for easy access. On [iPhone](https://support.apple.com/guide/iphone/iphea86e5236/ios), use Safari → Share → Add to Home Screen → Open as Web App → Add. On [Android](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid), use Chrome → ⋮ → Add to Home screen → Install.
3. Launch from the new icon and tap **Download library**. Wait for **Ready offline**. Close the app, switch to airplane mode and open it again.

Already using Wikistrip? Tap **Update library** when it appears. Use the installed app or a regular browser tab. Private sessions may discard the library even during an update. Check the status in the browser or installed app you plan to use. They may have separate storage. Devices can reclaim space, and clearing site data removes the download. Recheck before each trip.

## What's inside

| Collection | Entries | Try one |
| --- | ---: | --- |
| First aid, health and medicine | 699 | [CPR · MedlinePlus](https://hopferry.github.io/wikistrip/#guide/cpr) |
| Food, water and gardening | 96 | [Emergency water · CDC](https://hopferry.github.io/wikistrip/#guide/boil) |
| Shelter, fire and navigation | 85 | [Outdoor emergency plan · NPS](https://hopferry.github.io/wikistrip/#guide/lost) |
| Weather and emergency plans | 36 | [Power outages · FEMA](https://hopferry.github.io/wikistrip/#guide/blackout) |
| Repairs and practical skills | 129 | [Bicycle valves · Bicycles Stack Exchange](https://hopferry.github.io/wikistrip/#guide/bicycles-8162) |
| Communications and technology | 187 | [Listing files · tldr pages](https://hopferry.github.io/wikistrip/#guide/cmd-common-ls) |
| Science and maths | 106 | [Pythagorean theorem · Wikipedia](https://hopferry.github.io/wikistrip/#guide/wiki-pythagorean-theorem) |
| Languages | 502 | [Spanish directions · Wikivoyage](https://hopferry.github.io/wikistrip/#guide/say-spanish-directions) |

The count includes reference excerpts, community answers, command examples and phrasebook sections. Each phrasebook section groups multiple translations. There are **10,164 phrase pairs in 30 languages**.

### Four tools work offline

[Emergency numbers for 219 destinations](https://hopferry.github.io/wikistrip/#tool/numbers) · [Unit converter](https://hopferry.github.io/wikistrip/#tool/units) · [Map scale and travel time](https://hopferry.github.io/wikistrip/#tool/timing) · [Morse code chart](https://hopferry.github.io/wikistrip/#tool/morse)

> [!IMPORTANT]
> This edition is a snapshot from 20 December 2026. It has no live alerts, GPS, maps or emergency communications. Check numbers and conditions locally before travel. US guides may refer to 911. Get professional help in an emergency. Wikistrip has not independently reviewed the clinical content or verified every translation and community answer.

## How it stays small

The app decompresses a single gzip [library](docs/library.bin) on your device. The download includes all text, source and licence references, tools, illustrations, icons and fonts. It excludes screenshots, development tools and external sites. The build measures the full bundle in decimal MB and rejects editions of 5 MB or more.

- **Local search** covers titles, publishers, keywords, translations and article text. Press `/` to jump to search. Results appear in batches of 40.
- **Verified downloads** compare files with SHA-256 checksums. The progress bar tracks transfers. A new edition becomes active once all files pass verification.
- **Privacy** with local bookmarks and theme preferences, no account or analytics. GitHub Pages serves the files. Opening external references contacts the linked site.

## Run locally

Use a current browser with service workers and gzip DecompressionStream support. Serve the checked-in site directly at [localhost:8000](http://localhost:8000/). Deployment requires HTTPS.

```sh
python3 -m http.server 8000 --directory docs
```

After changes, run the build with Node.js 22+ and commit the generated files in `docs/`. No external data fetch is needed to build from the [published records](imports/records).

```sh
npm ci
npm run build
npx playwright install chromium webkit
npm test
node tests/upgrade.cjs
```

The offline tests simulate a corrupt file, retry, close the tab, disable networking, render every entry and exercise both search and tools. The upgrade test uses the first commit from a full checkout and checks bookmark retention. GitHub Pages serves `/docs` from `main`.

## Correct or contribute

[Report an issue](https://github.com/hopferry/wikistrip/issues/new) with the entry title, source and location of the error. Corrections to source prose belong upstream. See the [import notes](imports/README.md) for refreshing a snapshot and checking changes.

The [MIT licence](LICENSE) covers the code. [Source-specific terms](SOURCES.md) apply to the library, fonts and icons.
