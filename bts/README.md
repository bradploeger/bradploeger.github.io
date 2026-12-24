# BTS

Three Georgia land title tools on one page. Unlisted: not linked from the home page, and marked `noindex`.
Every title file, parcel and deed in it is made up. Do not add client information.

| Folder | Tool |
| --- | --- |
| `plot/` | Check a legal: plots metes and bounds, tests closure, compares with saved parcels, reads scanned deeds |
| `files/` | Prior files: checks a land lot reference and finds earlier title files (made-up samples) |
| `map/` | Georgia map: counties through time, militia districts, land districts and land lots |
| `data/` | Fulton land lots, county line and roads, shared by the tools |

`index.html` holds the tabs and `link.js` adds the buttons that pass a description from one tool to another.

Scans are read in the browser by Tesseract (`plot/ocr/`), twice at two sizes. Differences, unclear numbers and
impossible values are listed for a person to settle. Nothing is uploaded. It cannot read handwriting.

## Third-party material

These keep their own terms and are not covered by the site's CC BY 4.0 license.

- PDF.js (Mozilla), Tesseract.js, Tesseract core and the English language data: Apache License 2.0, in `plot/LICENSE-apache-2.0.txt`.
- Land lots and militia districts: the sources credited under "Sources and limits" in the Georgia map.
- Past county lines: Newberry Library, Atlas of Historical County Boundaries. The library allows reuse for
  any lawful purpose, commercial or not (https://publications.newberry.org/ahcb/usingatlas.html).
- Roads: U.S. Census Bureau, TIGER/Line 2026.
