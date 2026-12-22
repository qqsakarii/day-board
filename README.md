# Day board

Rate board for dispatch training: 147 US cities, 21,442 lanes, 7 truck types. Search with deadhead radius, profit per lane, offer checker, week planner, load tracker, broker book, market map, music and two mini games.

Your loads, brokers and notes stay in your own browser. They are never uploaded.

**Site:** https://qqsakarii.github.io/day-board/

## What updates
A GitHub Actions job runs every day at 10:17 UTC. It uses no AI and no keys.

| Data | New numbers appear |
|---|---|
| US diesel price | weekly |
| DAT regional rates | weekly |
| Lane rates and state map | weekly, with the DAT report |

If a source fails, the site keeps its last good numbers. To run it now: Actions, Update the board, Run workflow.

## Folders
- `site/` the website. `site/ocr/` is Tesseract.js (Apache 2.0), which reads load board screenshots inside the browser, nothing is uploaded
- `updater/` the daily script
- `sheet/day_board.xlsx` the spreadsheet, a December 2026 copy that does not update

Rates are estimates. The level comes from the public weekly DAT reports, differences between lanes from the [Lane Cost](https://lanecost.com) index, and the result was checked against 34 real offers. They are not open loads and not quotes. Reefer and flatbed use DAT national rates, other truck types a national ratio to dry van. This project is not connected to DAT. City list: [GeoNames](https://www.geonames.org), CC BY 4.0. The background video belongs to its original author. Songs play through YouTube's own player and are not stored here.
