# CostLens

> **Stop shop owners from losing cash on paper profits.**  
> Built fresh for **Zura Hack: Beta Edition** (Track 02: Fintech & Payments).
>
> - **Live App:** https://costlens-eta.vercel.app/
> - **Demo Video:** https://x.com/Zanny_Q/status/2134533501735039107

## The Problem
Under rapid inflation and supplier price shifts, retail SMEs see "paper profits" on historical cost while silently eroding working capital—selling items at a nominal markup only to discover the cash collected cannot buy back the same carton at today's wholesale invoice price.

## How CostLens Works
1. **Upload or Load Sample (`/workspace`):** Snap a supplier invoice photo (Vision OCR), upload a PDF (`unpdf`) or CSV/text, or click a built-in retail/pharmacy sample (`Lagos Provision Store`, `Community Pharmacy`).
2. **Human-in-the-Loop Confirmation:** Review and edit extracted carton counts, units per carton, previous costs, and shelf prices.
3. **100% Deterministic Financial Engine (`lib/finance/engine.ts`):**
   - Normalizes cartons/bags/boxes into single retail units.
   - Compares **Historical Margin** vs. **Replacement-Cost Margin** and flags `SELLING BELOW REPLACEMENT` SKUs.
   - Computes exact rounded shelf prices for any target margin (`5%–40%` slider).
   - Allocates limited working capital greedily to highest-yield, fastest-moving SKUs.
4. **Offline-Resilient Export:** Persists drafts in `localStorage` and exports 1-click **CSV** and **Print/PDF Restock Plans**.

## API Endpoints
- `GET /api/health` — Service status & extraction mode
- `POST /api/extract-invoice` — Extracts line items from invoice images, PDFs (`unpdf`), or text
- `POST /api/analyze` — Runs the deterministic replacement-cost & working-capital engine
- `GET/POST /api/area-prices` — Crowdsourced nearby shop price board filtered by GPS radius (km)
- `GET /api/reverse-geocode` & `GET /api/geocode-search` — Device GPS & manual area search via OpenStreetMap Nominatim
- `POST /api/price-lookup` — Live online price lookup via optional `TAVILY_API_KEY` (falls back to direct Google/Jumia/PricePally links)

## Tech Stack & Credits
- **Framework:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Parsing & Validation:** `unpdf`, `zod`, `lucide-react`
- **Testing:** `vitest` (`npm test` — 11 offline unit & API tests)
- **Public APIs & Optional Tools:** OpenStreetMap Nominatim (geocoding), optional Tavily Search API (`TAVILY_API_KEY`), optional Groq / OpenRouter Vision (gracefully uses deterministic parser + editable table when keys are omitted)

## Local Setup & Testing
```bash
npm install
cp .env.example .env.local   # optional: add GROQ_API_KEY or OPENROUTER_API_KEY
npm test                     # runs 7 offline unit & API tests (no secrets required)
npm run typecheck            # tsc --noEmit
npm run build                # next build
npm run dev                  # http://localhost:3000
```
