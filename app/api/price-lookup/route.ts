import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractRealisticUnitPrices } from "@/lib/finance/priceExtract";

const LookupSchema = z.object({
  productName: z.string().min(2).max(100),
  area: z.string().max(80).optional(),
  currencySymbol: z.string().max(4).default("₦"),
  unitCost: z.number().positive().optional(),
});

export interface PriceLookupSource {
  title: string;
  domain: string;
  url: string;
  unitPrice?: number;
}

function getDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "web";
  }
}

/**
 * Optional live web price lookup via Tavily Search API (`TAVILY_API_KEY`).
 * Filters out carton/junk numbers relative to `unitCost` and never fabricates prices.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = LookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: "Provide a valid product name." },
        { status: 400 }
      );
    }

    const { productName, area, currencySymbol, unitCost } = parsed.data;
    const locationPart = area?.trim() || "Nigeria";
    const query = `${productName} price ${locationPart}`;
    const quickLinks = [
      {
        label: "Google",
        url: `https://www.google.com/search?q=${encodeURIComponent(`${query} buy`)}`,
      },
      {
        label: "Jumia",
        url: `https://www.jumia.com.ng/catalog/?q=${encodeURIComponent(productName)}`,
      },
      {
        label: "PricePally",
        url: `https://www.pricepally.com/search?q=${encodeURIComponent(productName)}`,
      },
    ];

    const tavilyKey = process.env.TAVILY_API_KEY;
    if (!tavilyKey) {
      return NextResponse.json({
        ok: true,
        mode: "manual_links",
        query,
        currencySymbol,
        typicalPrice: null,
        note: "Live auto-lookup is not enabled on this server. Check prices directly:",
        sources: [],
        quickLinks,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey,
        query: `${query} supermarket price`,
        search_depth: "basic",
        max_results: 4,
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({
        ok: true,
        mode: "manual_links",
        query,
        currencySymbol,
        typicalPrice: null,
        note: `Web search unavailable (HTTP ${res.status}). Check prices directly:`,
        sources: [],
        quickLinks,
      });
    }

    const data = (await res.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };

    const allRealisticPrices: number[] = [];
    const sources: PriceLookupSource[] = (Array.isArray(data?.results) ? data.results : [])
      .slice(0, 3)
      .map((r) => {
        const title = String(r.title || "Store listing").replace(/\s+/g, " ").trim();
        const url = String(r.url || "");
        const content = String(r.content || "");
        const prices = extractRealisticUnitPrices(`${title} ${content}`, unitCost);
        if (prices.length > 0) allRealisticPrices.push(prices[0]);
        return {
          title,
          domain: getDomain(url),
          url,
          unitPrice: prices[0],
        };
      })
      .filter((s) => Boolean(s.url));

    allRealisticPrices.sort((a, b) => a - b);
    const typicalPrice =
      allRealisticPrices.length > 0
        ? allRealisticPrices[Math.floor(allRealisticPrices.length / 2)]
        : null;

    return NextResponse.json({
      ok: true,
      mode: "live_web_search",
      query,
      currencySymbol,
      typicalPrice,
      note: typicalPrice
        ? `Estimated online price around ${locationPart} based on live store listings.`
        : `Found store listings around ${locationPart} (exact single-unit price not listed—tap a store to view).`,
      sources,
      quickLinks,
    });
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON payload." },
      { status: 400 }
    );
  }
}
