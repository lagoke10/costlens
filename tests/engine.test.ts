import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { analyzeCostLens } from "@/lib/finance/engine";
import { INVOICE_PRESETS } from "@/lib/samples/invoices";
import {
  extractJsonArrayOrObject,
  parseInvoiceTextDeterministic,
} from "@/lib/ai/extractInvoice";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as postAnalyze } from "@/app/api/analyze/route";
import { POST as postExtractInvoice } from "@/app/api/extract-invoice/route";
import {
  GET as getAreaPrices,
  POST as postAreaPrices,
} from "@/app/api/area-prices/route";
import { GET as getReverseGeocode } from "@/app/api/reverse-geocode/route";
import { GET as getGeocodeSearch } from "@/app/api/geocode-search/route";
import { POST as postPriceLookup } from "@/app/api/price-lookup/route";
import { extractRealisticUnitPrices } from "@/lib/finance/priceExtract";
import { coarsenCoord, haversineKm } from "@/lib/geo/distance";

describe("CostLens Deterministic Financial Engine", () => {
  it("flags selling below replacement cost and computes exact restock shortfall", () => {
    const preset = INVOICE_PRESETS[0];
    const summary = analyzeCostLens(preset.payload);

    const indomie = summary.items.find((i) => i.id === "sku-indomie")!;
    expect(indomie.previousUnitCost).toBe(280);
    expect(indomie.newUnitCost).toBe(370);
    expect(indomie.historicalMarginPerUnit).toBe(70);
    expect(indomie.replacementMarginPerUnit).toBe(-20);
    expect(indomie.replenishmentGapPerPack).toBe(-800);
    expect(indomie.alert).toBe("CAPITAL_LOSS_BELOW_REPLACEMENT");
    expect(indomie.suggestedRetailPrice).toBe(440); // ceil(370 / 0.85 / 10) * 10 = 440

    expect(summary.capitalLossSkuCount).toBe(1);
    expect(summary.totalRestockNeed).toBe(1374200);
    expect(summary.capitalShortfall).toBe(724200);
    expect(summary.totalAllocatedSpend).toBeLessThanOrEqual(650000);
  });

  it("allocates limited working capital greedily without exceeding available cash", () => {
    const summary = analyzeCostLens({
      availableWorkingCapital: 100000,
      targetMarginPct: 15,
      items: [
        {
          id: "a",
          skuName: "High Margin SKU",
          packUnit: "carton",
          unitsPerPack: 10,
          previousCostPerPack: 8000,
          newInvoiceCostPerPack: 10000,
          currentRetailPricePerUnit: 1300,
          desiredPacksToRestock: 6,
          monthlyVelocityUnits: 1000,
        },
        {
          id: "b",
          skuName: "Low Margin SKU",
          packUnit: "carton",
          unitsPerPack: 10,
          previousCostPerPack: 19000,
          newInvoiceCostPerPack: 20000,
          currentRetailPricePerUnit: 2100,
          desiredPacksToRestock: 5,
          monthlyVelocityUnits: 100,
        },
      ],
    });

    expect(summary.totalAllocatedSpend).toBe(100000);
    expect(summary.remainingCash).toBe(0);
    const high = summary.items.find((i) => i.id === "a")!;
    expect(high.allocatedPacks).toBe(6);
  });
});

describe("Invoice Text Parser & JSON Extractor", () => {
  it("parses pipe-delimited supplier invoice text deterministically", () => {
    const items = parseInvoiceTextDeterministic(
      INVOICE_PRESETS[0].rawInvoiceText
    );
    expect(items.length).toBe(4);
    expect(items[0].skuName).toContain("Indomie");
    expect(items[0].unitsPerPack).toBe(40);
    expect(items[0].newInvoiceCostPerPack).toBe(14800);
    expect(items[0].previousCostPerPack).toBe(11200);
    expect(items[0].currentRetailPricePerUnit).toBe(350);
  });

  it("repairs fenced JSON with trailing commas", () => {
    const parsed = extractJsonArrayOrObject(
      '```json\n{"items":[{"skuName":"Rice","newInvoiceCostPerPack":50000,}]}\n```'
    ) as { items: Array<{ skuName: string }> };
    expect(parsed.items[0].skuName).toBe("Rice");
  });
});

describe("CostLens API Routes (Offline)", () => {
  const origGroq = process.env.GROQ_API_KEY;
  const origOr = process.env.OPENROUTER_API_KEY;

  beforeEach(() => {
    delete process.env.GROQ_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
  });

  afterEach(() => {
    if (origGroq !== undefined) process.env.GROQ_API_KEY = origGroq;
    if (origOr !== undefined) process.env.OPENROUTER_API_KEY = origOr;
  });

  it("returns 200 on GET /api/health", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.service).toBe("CostLens");
  });

  it("returns 400 on invalid POST /api/analyze payload and 200 on valid payload", async () => {
    const badReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availableWorkingCapital: -10, items: [] }),
    });
    expect((await postAnalyze(badReq)).status).toBe(400);

    const goodReq = new NextRequest("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(INVOICE_PRESETS[0].payload),
    });
    const goodRes = await postAnalyze(goodReq);
    expect(goodRes.status).toBe(200);
    const body = await goodRes.json();
    expect(body.summary.capitalLossSkuCount).toBe(1);
  });

  it("extracts invoice text via POST /api/extract-invoice without API keys", async () => {
    const req = new NextRequest("http://localhost:3000/api/extract-invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText: INVOICE_PRESETS[1].rawInvoiceText }),
    });
    const res = await postExtractInvoice(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items.length).toBe(3);
  });

  it("computes neighbor shop price comparison & stores real area price reports", async () => {
    const withNeighbor = analyzeCostLens({
      availableWorkingCapital: 200000,
      targetMarginPct: 15,
      items: [
        {
          ...INVOICE_PRESETS[0].payload.items[0],
          neighborPricePerUnit: 410,
        },
      ],
    });
    expect(withNeighbor.items[0].neighborComparison?.status).toBe(
      "MATCH_WITH_LOWER_PROFIT"
    );

    const postReq = new NextRequest("http://localhost:3000/api/area-prices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        area: "Surulere",
        skuName: "Indomie Super Pack 70g",
        currencySymbol: "₦",
        pricePerUnit: 410,
      }),
    });
    expect((await postAreaPrices(postReq)).status).toBe(201);

    const getReq = new NextRequest(
      "http://localhost:3000/api/area-prices?area=Surulere"
    );
    const getRes = await getAreaPrices(getReq);
    expect(getRes.status).toBe(200);
    const areaBody = await getRes.json();
    expect(areaBody.reports.length).toBeGreaterThan(0);
    expect(areaBody.reports[0].pricePerUnit).toBe(410);
  });

  it("coarsens GPS coordinates and filters area price reports by km radius", async () => {
    expect(coarsenCoord(6.496944)).toBe(6.5);
    expect(coarsenCoord(3.356789)).toBe(3.36);

    // Surulere to Yaba (~2-3 km) vs Surulere to Abuja (~530+ km)
    const lagosDist = haversineKm(6.5, 3.36, 6.51, 3.38);
    expect(lagosDist).toBeGreaterThan(1);
    expect(lagosDist).toBeLessThan(5);

    const postNear = new NextRequest("http://localhost:3000/api/area-prices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        area: "Yaba, Lagos",
        skuName: "Peak Evaporated Milk 160g",
        currencySymbol: "₦",
        pricePerUnit: 1200,
        lat: 6.5142,
        lng: 3.3779,
      }),
    });
    const postFar = new NextRequest("http://localhost:3000/api/area-prices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        area: "Wuse, Abuja",
        skuName: "Peak Evaporated Milk 160g",
        currencySymbol: "₦",
        pricePerUnit: 1350,
        lat: 9.0579,
        lng: 7.4951,
      }),
    });

    const nearRes = await postAreaPrices(postNear);
    expect(nearRes.status).toBe(201);
    const nearData = await nearRes.json();
    expect(nearData.report.lat).toBe(6.51);
    expect(nearData.report.lng).toBe(3.38);
    expect((await postAreaPrices(postFar)).status).toBe(201);

    const radiusReq = new NextRequest(
      "http://localhost:3000/api/area-prices?lat=6.5&lng=3.36&radiusKm=10"
    );
    const radiusRes = await getAreaPrices(radiusReq);
    expect(radiusRes.status).toBe(200);
    const radiusBody = await radiusRes.json();
    expect(radiusBody.mode).toBe("radius");
    expect(radiusBody.radiusKm).toBe(10);
    expect(
      radiusBody.reports.some((r: { area: string }) => r.area === "Yaba, Lagos")
    ).toBe(true);
    expect(
      radiusBody.reports.some((r: { area: string }) => r.area === "Wuse, Abuja")
    ).toBe(false);
    expect(typeof radiusBody.reports[0].distanceKm).toBe("number");
  });

  it("returns 400 when /api/reverse-geocode is missing or has invalid coordinates", async () => {
    const missing = new NextRequest("http://localhost:3000/api/reverse-geocode");
    expect((await getReverseGeocode(missing)).status).toBe(400);

    const outOfRange = new NextRequest(
      "http://localhost:3000/api/reverse-geocode?lat=120&lng=3.36"
    );
    expect((await getReverseGeocode(outOfRange)).status).toBe(400);
  });

  it("validates /api/geocode-search and returns honest manual links on /api/price-lookup without TAVILY_API_KEY", async () => {
    const shortQuery = new NextRequest(
      "http://localhost:3000/api/geocode-search?q=a"
    );
    expect((await getGeocodeSearch(shortQuery)).status).toBe(400);

    const origTavily = process.env.TAVILY_API_KEY;
    delete process.env.TAVILY_API_KEY;
    try {
      const lookupReq = new NextRequest("http://localhost:3000/api/price-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: "Indomie Super Pack 70g",
          area: "Yaba, Lagos",
          currencySymbol: "₦",
        }),
      });
      const lookupRes = await postPriceLookup(lookupReq);
      expect(lookupRes.status).toBe(200);
      const lookupBody = await lookupRes.json();
      expect(lookupBody.mode).toBe("manual_links");
      expect(lookupBody.sources).toEqual([]);
      expect(lookupBody.quickLinks.length).toBe(3);

      // Filter out stray numbers ("in 1L") and carton prices ("₦57,550") relative to unitCost ₦2,800
      const realistic = extractRealisticUnitPrices(
        "Devon King's Oil in 1L bottle ₦3,400 or carton ₦57,550 (N1 promo)",
        2800
      );
      expect(realistic).toEqual([3400]);
    } finally {
      if (origTavily !== undefined) process.env.TAVILY_API_KEY = origTavily;
    }
  });
});
