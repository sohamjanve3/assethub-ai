# AssetHub AI

A unified, AI-powered asset-discovery platform for **interior designers** — one search surface over otherwise fragmented 3D-asset sources (SketchUp, V-Ray), with natural-language search powered by Google Gemini.

## Why

Interior designers lose hours hunting for usable 3D models across siloed libraries with inconsistent metadata. AssetHub tackles one profession's workflow deeply instead of being a generic asset search: type what you need in plain language and get back relevant, well-tagged assets.

## Features

- **Natural-language search** — Gemini parses intent (style, object, material) and matches it against the catalog. Falls back to a local regex intent parser when no API key is set.
- **Unified catalog** — normalises assets from multiple sources into one schema (title, category, style, tags, polygon count, license).
- **Pluggable backend** — Supabase for storage/auth when configured; otherwise a local JSON database (`data/local_db.json`) and mock auth, so it runs with zero setup.

## Stack

- **Backend:** Node.js + Express
- **AI:** Google Gemini (optional; graceful local fallback)
- **Data/Auth:** Supabase (optional; local JSON fallback)

## Run locally

```bash
npm install
cp .env.example .env   # optional: add GEMINI_API_KEY + Supabase creds
npm run dev            # starts the Express server
```

Without any keys it runs against the bundled local catalog with mock auth — useful for a quick demo.

## Configuration

All config is optional (see `.env.example`):

| Var | Purpose |
|---|---|
| `GEMINI_API_KEY` | Natural-language search (falls back to regex parser) |
| `SUPABASE_URL` / `SUPABASE_KEY` | Cloud storage + auth (falls back to local JSON) |
| `PORT` | Server port |

## License

MIT
