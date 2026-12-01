# session3 — Realtor Portal

Realtors sign up, get their own public portal link, and list properties with photos and prices. Built with Vite + Firebase (Auth + Firestore, free Spark plan).

## Pages
- `index.html` — login / signup (email + Google)
- `dashboard.html` — realtor's private dashboard: profile, portal link, add/edit/delete listings
- `realtor.html?u=<link-name>` — public portal anyone can view

## Run
```
npm install
npm run dev
```

## Firebase setup
1. Authentication → enable Email/Password (and Google).
2. Create a Firestore database with ID `(default)`.
3. Paste `firestore.rules` into Firestore → Rules and publish.

Check everything end-to-end: `node scripts/smoke-test.mjs`

> Never commit a service-account key; it's not needed for this app.
