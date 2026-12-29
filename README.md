# nfl-prop-picks

- `index.html`: NFL page. `nba/index.html`: NBA page.
- `apps.js`: FanDuel / DraftKings / Robinhood / BetMGM price comparison used by both pages.
- `nba/robinhood.json`: saved Kalshi prices (cents, before fees) used to estimate Robinhood. Ignored after 3 hours.

**When rebuilding a page, keep its last script tag**, or the comparison disappears:
`<script src="apps.js"></script>` (NFL) and `<script src="../apps.js"></script>` (NBA).
