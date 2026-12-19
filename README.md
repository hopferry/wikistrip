<div align="center">
  <a href="https://hopferry.github.io/wikistrip/"><img src="docs/assets/192.png" width="80" alt="An open book with a mountain and a rising sun"></a>
  <h1>Wikistrip</h1>
  <p><strong>48 field guides in your pocket. One 289 KB download.</strong></p>
  <p><a href="https://hopferry.github.io/wikistrip/"><strong>Open Wikistrip ↗</strong></a> &nbsp; · &nbsp; <a href="#take-it-offline">Install on your phone</a> &nbsp; · &nbsp; <a href="docs/library.json">Browse the data</a> &nbsp; · &nbsp; <a href="SOURCES.md">Sources</a></p>
  <a href="https://hopferry.github.io/wikistrip/"><img src="docs/assets/lake.webp" width="100%" alt="An alpine lake, pine trees and a cabin below snowy peaks"></a>
</div>

## When the signal drops

How long will food keep during a power cut? What should you do if you lose the trail? Wikistrip keeps short, searchable answers on your phone. Every guide fits into a handful of steps. Bookmark the ones you want close at hand.

<p align="center">
  <img src="preview/library.png" width="31%" alt="The illustrated library and one-button download">
  &nbsp;
  <img src="preview/search.png" width="31%" alt="Offline search results for water">
  &nbsp;
  <img src="preview/reader.png" width="31%" alt="Reading a bookmarked guide in dark mode, offline">
</p>

## Take it offline

1. Open **[hopferry.github.io/wikistrip](https://hopferry.github.io/wikistrip/)** while connected.
2. Add it to your home screen for easy access. On [iPhone](https://support.apple.com/guide/iphone/iphea86e5236/ios), use Safari → Share → Add to Home Screen → Open as Web App → Add. On [Android](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid), use Chrome → ⋮ → Add to Home screen → Install.
3. Launch from the new icon and tap **Download library**. Wait for **Ready offline**. Close the app, switch to airplane mode and open it again.

You can also download in a regular browser tab. Check the status in the browser or installed app you plan to use. They may have separate storage. Devices can reclaim space, and clearing site data removes the download. Recheck before each trip.

## What's inside

| Collection | Guides | Try one |
| --- | ---: | --- |
| First aid | 9 | [Recognise hypothermia](https://hopferry.github.io/wikistrip/#guide/hypothermia) |
| Food & water | 8 | [Make water safe to drink](https://hopferry.github.io/wikistrip/#guide/boil) |
| Shelter & fire | 7 | [Choose a safe campsite](https://hopferry.github.io/wikistrip/#guide/campsite) |
| Navigation | 8 | [Read contour lines](https://hopferry.github.io/wikistrip/#guide/contours) |
| Weather | 8 | [Stay safe in a thunderstorm](https://hopferry.github.io/wikistrip/#guide/lightning) |
| Practical skills | 8 | [Handle a power cut](https://hopferry.github.io/wikistrip/#guide/blackout) |

> [!IMPORTANT]
> This is a general reference. The guides have not had independent clinical review. In an emergency, seek professional help and follow local instructions. Carry a suitable map. Wikistrip has no live alerts, location service or emergency communications.

## How it stays small

The entire [guide database](docs/library.json) is about 32 KB. The rest of the download includes the app, illustrations, icons and fonts. The displayed total rounds up to the nearest decimal KB before transfer compression. The build rejects editions of 300 KB or more. Screenshots, tests and development tools stay outside the download.

- **Local search** scans titles, keywords and full text. Press `/` to jump to search on a keyboard.
- **One download** verifies each file against the build manifest. Progress tracks verified bytes. A new edition becomes active after the files are saved. Tap **Update library** when offered.
- **Private by design** with on-device bookmarks and theme settings, no account, analytics, remote fonts or runtime dependencies. GitHub Pages serves the site. Opening source links connects to external sites.

## Run locally

Serve the checked-in static site directly. Service workers require localhost or HTTPS.

```sh
python3 -m http.server 8000 --directory docs
```

Open [localhost:8000](http://localhost:8000/). After changing any app file, regenerate the integrity manifest with Node.js 20+ and commit `docs/files.js` with your changes.

```sh
npm run build
npm ci
npx playwright install chromium webkit
npm test
```

Tests simulate a corrupt file, retry the download, close the tab, disable networking and reopen every guide in Chromium and WebKit. GitHub Pages serves `/docs` from `main`.

## Help improve a guide

[Open an issue](https://github.com/hopferry/wikistrip/issues/new) with the guide title, proposed correction and a reliable public reference. For new entries, use a stable ID, short steps and common search terms in [library.json](docs/library.json). Preserve IDs so people's bookmarks keep working.

[MIT license](LICENSE) for the code. See [sources and credits](SOURCES.md) for the text, type and artwork.
