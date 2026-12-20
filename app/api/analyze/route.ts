import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeCostLens } from "@/lib/finance/engine";

const SkuSchema = z.object({
  id: z.string().min(1),
  skuName: z.string().min(1),
  packUnit: z.string().default("carton"),
  unitsPerPack: z.number().positive(),
  previousCostPerPack: z.number().nonnegative(),
  newInvoiceCostPerPack: z.number().positive(),
  currentRetailPricePerUnit: z.number().nonnegative(),
  desiredPacksToRestock: z.number().int().nonnegative(),
  monthlyVelocityUnits: z.number().nonnegative().default(100),
});

const AnalyzeSchema = z.object({
  businessName: z.string().optional(),
  currencySymbol: z.string().max(4).optional(),
  availableWorkingCapital: z.number().nonnegative(),
  targetMarginPct: z.number().min(1).max(80),
  roundingStep: z.number().positive().optional(),
  items: z.array(SkuSchema).min(1).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = AnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: "INVALID_INPUT",
          message: "Please provide at least one valid SKU and non-negative working capital.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const summary = analyzeCostLens(parsed.data);
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return NextResponse.json(
      {
        code: "ANALYZE_ERROR",
        message: err instanceof Error ? err.message : "Failed to analyze invoice.",
      },
      { status: 500 }
    );
  }
}
