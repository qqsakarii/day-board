# Day board

Dry van rate board for dispatch training: 147 US cities, 21,442 lanes, an offer checker, a week planner and a market map.

**Site:** https://qqsakarii.github.io/day-board/

## What updates
A GitHub Actions job runs every day at 10:17 UTC. It uses no AI and no keys.

| Data | New numbers appear |
|---|---|
| US diesel price | weekly |
| DAT regional rates | weekly |
| Lane rates and state map | when Lane Cost releases a new month |

If a source fails, the site keeps its last good numbers. To run it now: Actions, Update the board, Run workflow.

## Folders
- `site/` the website
- `updater/` the daily script
- `sheet/day_board.xlsx` the spreadsheet, a December 2026 copy that does not update

Rates are estimates from the [Lane Cost](https://lanecost.com) index, adjusted to 34 real offers. They are not open loads and not quotes. This project is not connected to DAT.
