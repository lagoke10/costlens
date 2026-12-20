import { NextRequest, NextResponse } from "next/server";

export interface GeocodeResult {
  label: string;
  lat: number;
  lng: number;
}

/**
 * Forward-geocodes a neighborhood, market, or city name using OpenStreetMap Nominatim.
 * Free, no API key required; respects User-Agent policy.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2 || q.length > 100) {
    return NextResponse.json(
      { message: "Enter at least 2 characters to search a location." },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        q
      )}&addressdetails=1&limit=5`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent": "CostLens/0.1 (Zura Hack; hack@zura.com.ng)",
          "Accept-Language": "en",
        },
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json(
        { message: `Location search failed (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const raw = (await res.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      address?: Record<string, string | undefined>;
    }>;

    const results: GeocodeResult[] = (Array.isArray(raw) ? raw : [])
      .map((item) => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const a = item.address || {};
        const shortParts = [
          a.suburb || a.neighbourhood || a.quarter || a.town || a.village || a.road,
          a.city || a.city_district || a.state_district || a.state,
          a.country,
        ].filter(Boolean);
        const label =
          shortParts.length > 0
            ? shortParts.slice(0, 3).join(", ")
            : (item.display_name || "Unknown location").split(",").slice(0, 3).join(",").trim();
        return { label, lat, lng };
      })
      .filter((r): r is GeocodeResult => r !== null);

    return NextResponse.json({
      ok: true,
      query: q,
      results,
      source: "OpenStreetMap Nominatim",
    });
  } catch {
    return NextResponse.json(
      { message: "Could not reach location search service. Try again shortly." },
      { status: 502 }
    );
  }
}
