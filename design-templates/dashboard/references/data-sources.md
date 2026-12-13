# Data Sources — Real Data in a Dashboard Prototype

Read this when a dashboard must show numbers that come from a file or endpoint
instead of hard-coded sample values. Everything here is dependency-free:
`fetch()`, DOM APIs, `AbortController`, and `setTimeout`. Put the snippets at
the end of `<body>`, in the order they appear, and keep one `<script>` block.

## Non-negotiables

1. **Same origin by default.** Put `data.csv` / `data.json` next to
   `index.html` and fetch a relative URL (`./data.csv`). A cross-origin source
   is allowed only when it is explicitly configured and HTTPS.
2. **No secrets in the page.** Anything in HTML or JS is public. Proxy
   authenticated calls through your own backend; never ship an API key,
   bearer token, or private endpoint.
3. **Failures are UI states.** A failed request, unparsable CSV, or a wrong
   JSON shape must render an error state with a retry action — never a silent
   `console.error`, and never sample numbers presented as live data.
4. **Label sample data.** If no source is configured, keep the sample values
   but mark them (`data-sample="true"` plus a visible "Sample data" badge).
   Remove the badge only when real rows render. Never mix sample rows with
   real rows.
5. **Serve over HTTP(S).** `fetch()` of local files fails under `file://`.
   Preview with `python3 -m http.server` (or any static server).

## Source contracts

### CSV (`./data.csv`)

- UTF-8; first row is the header; one record per line.
- Fields may be quoted with `"`; `""` inside quotes is a literal quote;
  commas and newlines inside quotes belong to the field.
- Every data row must have exactly as many cells as the header.

```csv
date,revenue,accounts
2026-04-01,4120,118
"2026-04-02",4380,"124"
```

### JSON (`./data.json`)

Either a bare array of objects or an envelope:

```json
{
  "updatedAt": "2026-04-03T09:10:00Z",
  "rows": [
    { "date": "2026-04-01", "revenue": 4120, "accounts": 118 }
  ]
}
```

Required fields and their types are declared once (`REQUIRED` below). A
missing field, `null`, a numeric string, or a non-array payload is a
validation error — do not coerce it.

## 1. Read CSV

```js
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  const pushRow = () => {
    row.push(field);
    // Drop a truly blank line but keep rows of explicit empty cells.
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
    field = '';
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      pushRow();
    } else {
      field += c;
    }
  }
  if (quoted) throw new Error('CSV: unterminated quoted field');
  if (field !== '' || row.length) pushRow();
  if (!rows.length) throw new Error('CSV: empty file');

  const header = rows.shift().map(h => h.trim());
  if (header.some(h => !h)) throw new Error('CSV: empty header name');

  return rows.map((cells, i) => {
    if (cells.length !== header.length) {
      throw new Error(`CSV: row ${i + 2} has ${cells.length} cells, expected ${header.length}`);
    }
    return Object.fromEntries(header.map((key, j) => [key, cells[j]]));
  });
}

async function loadCsv(url, signal) {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`CSV: HTTP ${res.status}`);
  return parseCsv(await res.text());
}
```

`loadCsv()` rejects on HTTP errors, unterminated quotes, empty header names,
and ragged rows. A header-only file returns `[]` (the empty state). Catch every
rejection and call `showError(err, hasData)` — never fall through to a success
render.

## 2. Read JSON

```js
const REQUIRED = { date: 'string', revenue: 'number', accounts: 'number' };

function validateRows(payload) {
  const rows = Array.isArray(payload) ? payload : payload && payload.rows;
  if (!Array.isArray(rows)) {
    throw new Error('JSON: expected an array or { rows: [...] }');
  }
  rows.forEach((row, i) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      throw new Error(`JSON: row ${i} is not an object`);
    }
    for (const [key, type] of Object.entries(REQUIRED)) {
      const ok = type === 'number' ? Number.isFinite(row[key]) : typeof row[key] === type;
      if (!ok) throw new Error(`JSON: row ${i} "${key}" must be ${type}`);
    }
  });
  const updatedAt = payload && payload.updatedAt;
  if (updatedAt != null && Number.isNaN(Date.parse(updatedAt))) {
    throw new Error('JSON: invalid updatedAt timestamp');
  }
  return rows;
}

async function loadJson(url, signal) {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`JSON: HTTP ${res.status}`);
  return validateRows(await res.json());
}
```

A syntactically valid JSON document with an empty `rows` array is valid: render
the **empty** state, not an error. Malformed JSON, a non-array payload, or a
wrong field type is an error.

## 3. Render four states

Keep one status line outside the panels and announce only that:

```html
<div class="status-line" id="data-status" role="status" aria-live="polite"></div>
<button type="button" id="retry" hidden>Retry</button>
```

```js
const statusEl = document.getElementById('data-status');
const retryBtn = document.getElementById('retry');
const mainEl = document.querySelector('main');
let lastUpdated = null;

function showState(state, message) {
  mainEl.dataset.state = state;
  mainEl.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
  statusEl.textContent = message;
  retryBtn.hidden = state !== 'error' && state !== 'stale';
}

function render(rows, updatedAt) {
  if (!rows.length) {
    showState('empty', 'No data for this period yet.');
    return;
  }
  drawKpis(rows);    // your KPI renderer
  drawCharts(rows);  // your SVG renderer
  showState('ready', updatedAt ? `Updated ${updatedAt.toLocaleTimeString()}` : '');
}

function showError(err, hasData) {
  const detail = err instanceof Error ? err.message : String(err);
  if (hasData) {
    showState('stale', `Refresh failed — showing data from ${lastUpdated.toLocaleTimeString()}. ${detail}`);
  } else {
    showState('error', `Could not load dashboard data. ${detail}`);
  }
}

retryBtn.addEventListener('click', () => refresh());
```

| State | When | UI |
| --- | --- | --- |
| `loading` | first request in flight | skeleton, `aria-busy="true"`, "Loading data…" |
| `empty` | valid response with 0 rows | "No data for this period", filters stay usable, no error styling |
| `error` | request/parse/validation failed and nothing has rendered yet | readable message + **Retry**, form remains retryable |
| `stale` | refresh failed but previous rows exist | keep panels, show "showing data from HH:MM" + **Retry** |

`role="status"` / `aria-live="polite"` carries the loading, empty, error, and
stale messages. Do not put `aria-live` on chart panels — screen readers would
re-announce the whole dashboard on every poll. On failure keep the previous
numbers visible and mark them stale; blanking the panels destroys context.

## 4. Turn rows into marks

Build chart geometry from the fetched values, not from hard-coded points.
Keep the math numeric so it is safe to insert into SVG attributes:

```js
function polylinePoints(rows, key, width = 600, height = 200) {
  const values = rows.map(r => Number(r[key]));
  const max = Math.max(...values, 1);
  return values.map((v, i) => {
    const x = rows.length === 1 ? width / 2 : (i / (rows.length - 1)) * width;
    const y = height - (v / max) * (height - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

document.querySelector('#revenue-chart polyline')
  .setAttribute('points', polylinePoints(rows, 'revenue'));
```

Write text values with `textContent`, never `innerHTML`, and format numbers
with `Intl.NumberFormat` so real data cannot inject markup.

## 5. Poll without overlap, pause when hidden

Only include this block when a real source is configured (`data-source` on
`<body>`). Without it, skip polling entirely and keep the labeled sample
fallback from section 7.

`setTimeout` after each settled request is safer than `setInterval`: the next
tick is scheduled only after the previous one ends. If you must use
`setInterval`, keep the `inflight` guard and clear the interval on
`pagehide` / `visibilitychange`.

```js
const ALLOWED_ORIGINS = ['https://analytics.example.com']; // explicit, no wildcards

function resolveSource(raw) {
  const url = new URL(raw, location.href);
  if (url.origin === location.origin) return url;
  if (url.protocol !== 'https:' || !ALLOWED_ORIGINS.includes(url.origin)) {
    throw new Error('Data source is not in the allowlist');
  }
  return url;
}

const source = document.body.dataset.source; // "./data.csv" or "./data.json"
const BASE_DELAY = 5000;
const MAX_DELAY = 60000;
let timer = 0;
let inflight = null;
let failures = 0;

async function refresh() {
  if (inflight || document.hidden) return; // no overlapping requests, paused
  if (lastUpdated === null) showState('loading', 'Loading data…');

  const controller = new AbortController();
  inflight = controller;
  try {
    const url = resolveSource(source);
    const isJson = /\.json(\?|$)/i.test(url.pathname);
    const rows = isJson
      ? await loadJson(url, controller.signal)
      : await loadCsv(url, controller.signal);
    failures = 0;
    lastUpdated = new Date();
    render(rows, lastUpdated);
  } catch (err) {
    if (err.name !== 'AbortError') {
      failures++;
      showError(err, lastUpdated !== null);
    }
  } finally {
    inflight = null;
    schedule();
  }
}

function schedule() {
  clearTimeout(timer);
  if (document.hidden) return; // hidden tabs do no work
  const delay = failures ? Math.min(MAX_DELAY, BASE_DELAY * 2 ** failures) : BASE_DELAY;
  timer = setTimeout(refresh, delay);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(timer);
    if (inflight) inflight.abort(); // stop the in-flight request, do not count it as a failure
  } else {
    refresh(); // immediate catch-up, then normal cadence
  }
});

window.addEventListener('pagehide', () => {
  clearTimeout(timer);
  if (inflight) inflight.abort(); // cleanup on unload
});

refresh();
```

Exponential backoff (`5s → 10s → 20s → 40s → 60s`, capped) prevents a broken
endpoint from being hammered. `AbortError` is ignored so pausing a tab never
shows an error.

## 6. Security checklist

- Default to a relative, same-origin URL. Cross-origin only through an
  explicit allowlist; reject everything else before calling `fetch()`.
- Never place API keys, tokens, or private URLs in HTML/JS. Call your own
  backend, which holds the secret.
- Cross-origin endpoints must send `Access-Control-Allow-Origin` for the page
  origin. Do not set `credentials: 'include'` unless the backend actually needs
  cookies, and never combine credentials with a wildcard origin.
- Render untrusted strings with `textContent`; whitelist the fields you read.
  Never `eval`, never build markup with `innerHTML` from fetched data.
- Dependencies are not required: no chart CDN, no CSV library. Inline SVG and
  the parsers above cover the dashboard template.
- `resolveSource()` in the polling snippet is the allowlist gate: same-origin
  relative URLs pass, configured HTTPS origins pass, everything else throws
  before `fetch()` runs.

## 7. Sample data fallback

When no source is configured, keep the static sample dashboard and label it:

```html
<main data-sample="true" data-od-id="main">
  <p class="sample-badge" data-od-id="sample-badge">Sample data — not connected</p>
  ...
</main>
```

The badge must survive into the rendered page and must be removed only after a
real request succeeds. A dashboard that says "live" while showing hand-written
numbers is a lie; label it or omit the claim.
