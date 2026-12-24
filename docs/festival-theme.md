# Последний эфир 2026

A seasonal theme on top of OpenPartyGames' Doodle Notebook UI. The default is
New Year; add `?theme=classic` to the opening URL to compare the original skin.
Existing game state, timer semantics, room IDs, canvas, and phone interaction
components are unchanged.

- Cream paper, pine ink, berry warning, honey highlights, five wrapping-paper
  game colors. Colors are paired with the original text/shape state cues.
- TV: garland and restrained snowfall in the margins of the gathering screen,
  festive avatar ornaments, seasonal brand, same fixed 16:9 safe area.
- Phones: the same tokens, no falling decorations over interaction controls.
- Fonts are vendored Cyrillic WOFF2. No external CDN at runtime. License details
  in `apps/web/public/festival/ATTRIBUTION.txt`.
- Reduced motion disables seasonal movement; timers and submitted outcomes
  retain their semantic behavior.

## Local startup
Run Start-OpenPartyGames.cmd in the repository root or a fresh folder.
The script chooses a physical adapter with an IPv4 gateway. When automatic
detection is ambiguous it asks for the IP. It validates the address belongs
to the PC, writes `apps/web/dist/lan-config.json` (ignored build output), binds
Wrangler to all interfaces, and opens the LAN address rather than loopback.
Use `Start-OpenPartyGames.cmd update` for a non-destructive fast-forward update
and rebuild. On all devices use the same local network; allow inbound
connections only on the private network.

The manifest has seasonal icons and a service worker for static shell caching on secure origins. HTTP over a home LAN remains supported as an ordinary browser app. A service worker never caches the room API, reconnect traffic, or LAN configuration. Android/iOS standalone installation may require a trusted HTTPS origin; a browser session does not require one.
