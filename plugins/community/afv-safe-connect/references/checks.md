# Checks before sharing

1. Search the output folder for `op://`, `Bearer `, `api_key`, and `token`.
   Review each match. Report file names, not values.
2. Open the page and look at its network requests. None should carry a key.
3. Read `data.json`. Remove every field that the design does not use.
4. Confirm that the local server listens on `127.0.0.1` only and has a fixed
   list of routes, so it cannot be used to reach other addresses.
5. Disconnect the network and reload. The page should show its error or
   out-of-date state, not a blank area.

AFV hides a secret that a command prints unchanged. It cannot hide one that was
encoded or cut first, so do not rely on masking alone.
