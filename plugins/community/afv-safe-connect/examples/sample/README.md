# Example: orders dashboard

**Request:** "Connect this dashboard to our orders API."

**Choice:** a snapshot, because the page is a weekly report.

```sh
afv run -e ORDERS_TOKEN=Work/Orders-API/token -- node fetch-orders.ts
```

**Result**

- `data.json` has order date, total, and status. Customer names were left out
  because the design does not show them.
- The page shows when the snapshot was made.
- No key was found in the output folder.
