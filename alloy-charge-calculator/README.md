# Alloy Charge Calculator (HAAD) — Vercel version

Compositional control in melting & casting. This is the Flask app (`app.py` + `run_app.bat`)
rewritten in JavaScript so it runs on Vercel with no Python.

| File | What it is | Was |
|---|---|---|
| `index.html` | The web page (frontend) | `alloy_charge_haad.html` |
| `engine.js` | Data + calculation engine | the Python code in `app.py` |
| `api/data.js` | `GET /api/data` | Flask `/api/data` |
| `api/suggest.js` | `POST /api/suggest` | Flask `/api/suggest` |
| `api/calculate.js` | `POST /api/calculate` | Flask `/api/calculate` |
| `lib/read-body.js` | Reads the JSON request body | — |
| `vercel.json`, `package.json` | Vercel settings | `run_app.bat` |
| `dev-server.js`, `test.js` | Local run and checks only (not uploaded to Vercel) | — |

No packages to install: there are no dependencies.

## Deploy to Vercel

**Option A: website (no command line)**
1. Put this folder in a GitHub repository (upload the files as they are, keeping the `api` and `lib` folders).
2. On vercel.com: **Add New → Project → Import** that repository.
3. Click **Deploy**. (`vercel.json` sets everything; the Framework preset in the dashboard does not matter.)

**Option B: Vercel CLI**
```
npm i -g vercel
cd alloy-charge-calculator
vercel          # preview
vercel --prod   # production
```

## Run on your own computer
```
node dev-server.js        # then open http://127.0.0.1:3000
node test.js          # engine checks
```
You can also open `index.html` directly: with no server, the page uses the same engine in the browser.

## Notes
- The results are identical to the Python version (checked against `app.py`).
- The report date uses the browser's local time, not the Vercel server's (UTC).
- To add alloys or master alloys, edit the `DATA` block at the top of `engine.js`.
