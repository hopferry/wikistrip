# Library snapshot

[Publisher and licence notices](../SOURCES.md) apply to this directory and to the bundled copy. The original 48 independently written articles were removed. Old entry IDs point to source material covering the same or a related topic. The former embers and layering bookmarks open the fire and cold guidance. The former units and timing links open calculators.

## Data format

The [topic files](records) store one JSON array per entry, with one entry per line.

| Position | Value |
| --- | --- |
| 0 | Stable bookmark ID |
| 1 | Zero-based offset into [topics.json](topics.json) |
| 2 | Title or source-derived label |
| 3 | Publisher key in [sources.json](sources.json) |
| 4 | Original URL, including Wikimedia revision where applicable |
| 5 | Search aliases and tags |
| 6 | Text blocks in source order, or pairs of terms and translations |
| 7 | For Stack Exchange, question and answer credit arrays with display name, profile URL and licence version. The question credit also contains the question link. Field 4 is the answer link. |

The reader treats text as plain text. A leading hash, bullet or backtick followed by a space identifies a heading, list item or code example. [Tools](tools.json) contains the separate Morse table and country lookup. Their sources and terms are in [SOURCES.md](../SOURCES.md).

## Rebuild or refresh

Run `npm run build` at the repository root to validate the checked-in records, compress them and generate the service worker manifest. This uses the checked-in data and needs no publisher requests.

For a new edition, fetch a fresh source cache outside this repository. The optional fetch script requires Node.js, curl, tar, network access and an unused folder name. It requests public sites sequentially, follows Stack Exchange backoff instructions and takes several minutes. The raw cache can include unrelated copyrighted content and must stay outside the published collection.

```sh
npm ci
node scripts/fetch.mjs /tmp/wikistrip-new-edition
node scripts/import.mjs /tmp/wikistrip-new-edition
git diff -- imports
npm run build
npm test
```

The fetcher uses live agency pages, the latest MedlinePlus XML, current Wikimedia revisions, selected Stack Exchange IDs and a pinned tldr commit. Live pages can change. The published JSON files preserve the exact selected edition. The importer normalises whitespace, selects source sections, strips HTML and stores hashes in [checksums.json](checksums.json). These detect accidental edits after import. They do not prove accuracy or confer rights.

Before publishing a refresh, check the upstream licences, author credits and selection criteria. Compare changed records against the originals, especially tables, nested lists, emergency numbers and safety callouts. Correct extraction issues in the importer or exclude the record. Review counts, links, edition dates, screenshots and notices. Preserve bookmark IDs where possible. Run the upgrade test with a full checkout.
