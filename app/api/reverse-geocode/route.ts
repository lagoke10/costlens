import { NextRequest, NextResponse } from "next/server";

/**
 * Reverse-geocodes device coordinates to a neighborhood/city name using
 * OpenStreetMap Nominatim (free, 1 req/sec, attribution required).
 */
export async function GET(req: NextRequest) {
  const latParam = req.nextUrl.searchParams.get("lat");
  const lngParam = req.nextUrl.searchParams.get("lng");
  const lat = latParam !== null && latParam.trim() !== "" ? Number(latParam) : NaN;
  const lng = lngParam !== null && lngParam.trim() !== "" ? Number(lngParam) : NaN;
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json({ message: "Valid lat and lng are required." }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent": "CostLens/0.1 (Zura Hack; hack@zura.com.ng)",
          "Accept-Language": "en",
        },
      }
    );
    clearTimeout(timer);

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const a = data?.address || {};
    const neighborhood =
      a.suburb || a.neighbourhood || a.quarter || a.city_district || a.town || a.village;
    const city = a.city || a.state_district || a.state || a.county;
    const label = [neighborhood, city].filter(Boolean).join(", ") || "Your area";

    return NextResponse.json({ ok: true, label, source: "OpenStreetMap Nominatim" });
  } catch {
    return NextResponse.json({
      ok: true,
      label: `Near ${lat.toFixed(2)}, ${lng.toFixed(2)}`,
      source: "coordinates",
    });
  }
}
