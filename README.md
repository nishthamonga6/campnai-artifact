# Brief board

The Claude "Brief board" artifact, rebuilt in Next.js. Data is stored in MongoDB.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## Deploy to Vercel

1. Push this folder to a GitHub repo. `.env.local` is git-ignored, so it is not pushed.
2. On vercel.com: **Add New → Project**, import the repo, and keep the Next.js defaults.
3. Under **Settings → Environment Variables**, add the same variables as `.env.local` (see the table below).
4. In MongoDB Atlas, go to **Network Access** and allow `0.0.0.0/0`. Vercel's IP addresses change, so Atlas has to accept connections from anywhere.
5. Deploy.

| Variable | Needed? | What it does |
|---|---|---|
| `MONGODB_URI` | Yes | Atlas connection string |
| `MONGODB_DB` | No (default `briefboard`) | Database name. The `briefs` collection is created automatically. |
| `BOARD_PASSWORD` | Strongly recommended | Password for the whole site. Without it, anyone with the URL can see client budgets. The browser asks once, and any username works. |
| `ADMIN_PIN` | Recommended | Aditya enters this under "I'm Aditya: unlock brand cost". Only someone with the PIN can set the brand cost, and the server enforces it. |
| `ANTHROPIC_API_KEY` | Optional | Turns on "Paste what the client sent → Fill the form" (uses Claude Opus 5.5). Get a key at console.anthropic.com. |
| `SHEET_WEBHOOK_URL` | Optional | Logs each new brief to the Google Sheet (see below). |

## Logging new briefs to Google Sheets (optional)

The artifact used Claude's Google Sheets connector. This version uses a small Apps Script instead:

1. Open the brief log sheet, then go to **Extensions → Apps Script** and paste:
   ```js
   function doPost(e) {
     const { values } = JSON.parse(e.postData.contents);
     const sheet = SpreadsheetApp.getActive().getSheetByName("Briefs");
     values.forEach(r => sheet.appendRow(r));
     return ContentService.createTextOutput("ok");
   }
   ```
2. Click **Deploy → New deployment → Web app**. Set "Execute as" to **Me** and "Who has access" to **Anyone**.
3. Copy the web app URL into `SHEET_WEBHOOK_URL`.

## How it maps to the artifact

- `app/markup.ts` and `app/globals.css` hold the artifact's HTML and CSS, unchanged.
- `public/board.js` holds the artifact's script. Its Claude storage calls now go to `/api/briefs`, and the board refreshes every 5 seconds so the whole team sees changes.
- `app/api/*` contains the server routes for MongoDB, the PIN check, auto-fill and Sheet logging.
- `proxy.ts` adds the optional site password.
