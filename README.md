# nfl-prop-picks

- `index.html`: NFL page. `nba/index.html`: NBA page.
- `apps.js`: FanDuel / DraftKings / Robinhood / BetMGM price comparison used by both pages.
- `nba/robinhood.json`: saved Kalshi prices (cents, before fees) used to estimate Robinhood. Ignored after 3 hours.

**When rebuilding a page, keep its last script tag**, or the comparison disappears:
`<script src="apps.js"></script>` (NFL) and `<script src="../apps.js"></script>` (NBA).
- `nba/engine.js`: NBA data loading and prediction model, used by the page and by the job below.
- `nba/bot.mjs` with `.github/workflows/nba.yml`: saves each day's NBA plays before the first tip-off, grades them, and pulls Robinhood prices from Kalshi, and FanDuel and BetMGM prices when the `PROPLINE_KEY` secret exists. It also saves NFL prices for `apps.js`. It writes `plays.json`, `books.json` and `nfl-odds.json` to the `nba-data` branch. Don't edit or delete that branch: it is the results history.
