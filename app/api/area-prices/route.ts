import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { coarsenCoord, haversineKm } from "@/lib/geo/distance";

export interface AreaPriceReport {
  id: string;
  area: string;
  skuName: string;
  currencySymbol: string;
  pricePerUnit: number;
  reportedAt: string;
  lat?: number;
  lng?: number;
  distanceKm?: number;
}

const areaReportsStore: AreaPriceReport[] = [];

const ReportSchema = z.object({
  area: z.string().min(2).max(80),
  skuName: z.string().min(2).max(80),
  currencySymbol: z.string().max(4).default("₦"),
  pricePerUnit: z.number().positive(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const area = (params.get("area") || "").trim().toLowerCase();
  const lat = params.get("lat") ? Number(params.get("lat")) : NaN;
  const lng = params.get("lng") ? Number(params.get("lng")) : NaN;
  const radiusKm = Math.min(100, Math.max(1, Number(params.get("radiusKm")) || 10));
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  let reports: AreaPriceReport[];
  if (hasCoords) {
    reports = areaReportsStore
      .filter((r) => typeof r.lat === "number" && typeof r.lng === "number")
      .map((r) => ({ ...r, distanceKm: haversineKm(lat, lng, r.lat!, r.lng!) }))
      .filter((r) => (r.distanceKm ?? Infinity) <= radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  } else if (area) {
    reports = areaReportsStore.filter((r) => r.area.toLowerCase() === area);
  } else {
    reports = areaReportsStore;
  }

  return NextResponse.json({
    ok: true,
    mode: hasCoords ? "radius" : area ? "area" : "all",
    radiusKm: hasCoords ? radiusKm : undefined,
    reports: reports.slice(0, 30),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: "Provide area, product name, and positive unit price." },
        { status: 400 }
      );
    }

    const { lat, lng } = parsed.data;
    const report: AreaPriceReport = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      area: parsed.data.area.trim(),
      skuName: parsed.data.skuName.trim(),
      currencySymbol: parsed.data.currencySymbol,
      pricePerUnit: Math.round(parsed.data.pricePerUnit * 100) / 100,
      reportedAt: new Date().toISOString(),
      lat: typeof lat === "number" ? coarsenCoord(lat) : undefined,
      lng: typeof lng === "number" ? coarsenCoord(lng) : undefined,
    };

    areaReportsStore.unshift(report);
    if (areaReportsStore.length > 500) areaReportsStore.length = 500;

    return NextResponse.json({ ok: true, report }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Invalid JSON payload." }, { status: 400 });
  }
}
