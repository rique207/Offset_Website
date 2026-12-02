# Offset Studio V9

Deploy the extracted files at the root of a Vercel project (Framework: Other). Keep `api/`, `lib/`, `index.html` and `vercel.json` together. No build command, cookies or API keys required. Node.js 22 recommended.

`/api/stats` and `/api/team` are Vercel serverless functions. The website first uses these endpoints, then tries public Roblox endpoints and the third-party RoProxy public relay if necessary. Only public group and username queries are sent; no login or secrets. In a static or file preview, browser requests depend on CORS and network access. Last successful values are stored locally where permitted, and the page retries automatically. A first visit with no network cannot display real data. The site does not fabricate Roblox figures or avatars.

Group: 244968556. Team usernames: lovevyrn, rikdevv, ZitDex. IdkDen uses initials. Edit the HTML and `lib/roblox.js` together if changing identifiers; the shared code is embedded in the HTML for the standalone preview.

Test `/api/stats` and `/api/team` after publishing. A 503 indicates upstream unavailability; 404 indicates deployment routing failure. If both Roblox and RoProxy are unavailable, retry later. The fallback proxy is a third-party service, not controlled by Offset or Roblox.
