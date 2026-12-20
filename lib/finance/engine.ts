import type {
  AnalyzeRequestPayload,
  CostLensSummary,
  MarginAlertStatus,
  SkuAnalysisResult,
} from "@/lib/contracts/costlens";

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundUpToStep(value: number, step: number): number {
  if (step <= 0) return Math.ceil(value);
  return Math.ceil(value / step) * step;
}

/**
 * 100% deterministic working-capital, replacement-cost margin,
 * repricing, and priority restock allocation engine.
 * Never uses LLM arithmetic.
 */
export function analyzeCostLens(payload: AnalyzeRequestPayload): CostLensSummary {
  const currencySymbol = payload.currencySymbol?.trim() || "₦";
  const businessName = payload.businessName?.trim() || "Retail Store";
  const availableCapital = Math.max(0, Number(payload.availableWorkingCapital) || 0);
  const targetMarginPct = Math.min(80, Math.max(1, Number(payload.targetMarginPct) || 15));
  const roundingStep = Math.max(1, Number(payload.roundingStep) || 10);
  const targetMarginFraction = targetMarginPct / 100;

  // Step 1: Per-SKU normalization, replacement-cost margin, and repricing
  const computed: SkuAnalysisResult[] = payload.items.map((item) => {
    const unitsPerPack = Math.max(1, Math.round(item.unitsPerPack));
    const prevPack = Math.max(0, item.previousCostPerPack);
    const newPack = Math.max(0.01, item.newInvoiceCostPerPack);
    const retail = Math.max(0, item.currentRetailPricePerUnit);
    const desiredPacks = Math.max(0, Math.round(item.desiredPacksToRestock));
    const velocity = Math.max(0, Math.round(item.monthlyVelocityUnits));

    const previousUnitCost = roundMoney(prevPack / unitsPerPack);
    const newUnitCost = roundMoney(newPack / unitsPerPack);
    const supplierInflationPct =
      prevPack > 0 ? roundMoney(((newPack - prevPack) / prevPack) * 100) : 0;

    const historicalMarginPerUnit = roundMoney(retail - previousUnitCost);
    const replacementMarginPerUnit = roundMoney(retail - newUnitCost);
    const replacementMarginPct =
      retail > 0 ? roundMoney((replacementMarginPerUnit / retail) * 100) : -100;

    const cashCollectedPerPack = roundMoney(retail * unitsPerPack);
    const replenishmentGapPerPack = roundMoney(cashCollectedPerPack - newPack);

    let alert: MarginAlertStatus = "HEALTHY";
    if (replacementMarginPerUnit < 0) {
      alert = "CAPITAL_LOSS_BELOW_REPLACEMENT";
    } else if (replacementMarginPct < targetMarginPct * 0.67) {
      alert = "THIN_REPLACEMENT_MARGIN";
    }

    const rawSuggestedPrice = newUnitCost / (1 - targetMarginFraction);
    const suggestedRetailPrice = roundUpToStep(rawSuggestedPrice, roundingStep);
    const priceIncreaseNeeded = roundMoney(Math.max(0, suggestedRetailPrice - retail));
    const totalRestockNeed = roundMoney(newPack * desiredPacks);

    // Priority score combines post-repricing unit margin % with monthly turnover demand
    const postRepriceMarginPerUnit = Math.max(1, suggestedRetailPrice - newUnitCost);
    const priorityScore = roundMoney(
      (postRepriceMarginPerUnit / newUnitCost) * Math.log10(Math.max(10, velocity)) * 100
    );

    let neighborComparison: SkuAnalysisResult["neighborComparison"];
    if (
      typeof item.neighborPricePerUnit === "number" &&
      item.neighborPricePerUnit > 0
    ) {
      const np = roundMoney(item.neighborPricePerUnit);
      if (np < newUnitCost) {
        neighborComparison = {
          neighborPrice: np,
          status: "NEIGHBOR_BELOW_COST",
          note: `Neighbor (${currencySymbol}${np}) is below today's cost (${currencySymbol}${newUnitCost}) — consider skipping this item.`,
        };
      } else if (suggestedRetailPrice <= np) {
        neighborComparison = {
          neighborPrice: np,
          status: "CAN_BEAT_OR_MATCH",
          note: `Your new price (${currencySymbol}${suggestedRetailPrice}) is still at or below neighbor (${currencySymbol}${np}).`,
        };
      } else {
        const matchProfit = roundMoney(np - newUnitCost);
        const matchMarginPct = roundMoney((matchProfit / np) * 100);
        neighborComparison = {
          neighborPrice: np,
          status: "MATCH_WITH_LOWER_PROFIT",
          note: `Neighbor sells at ${currencySymbol}${np}. Matching gives ${currencySymbol}${matchProfit}/piece (${matchMarginPct}% profit).`,
        };
      }
    }

    return {
      id: item.id,
      skuName: item.skuName,
      packUnit: item.packUnit || "carton",
      unitsPerPack,
      previousUnitCost,
      newUnitCost,
      supplierInflationPct,
      currentRetailPricePerUnit: retail,
      historicalMarginPerUnit,
      replacementMarginPerUnit,
      replacementMarginPct,
      cashCollectedPerPack,
      replenishmentGapPerPack,
      alert,
      suggestedRetailPrice,
      priceIncreaseNeeded,
      desiredPacksToRestock: desiredPacks,
      totalRestockNeed,
      allocatedPacks: 0,
      allocatedSpend: 0,
      unfundedPacks: desiredPacks,
      priorityScore,
      neighborComparison,
    };
  });

  // Step 2: Priority Working-Capital Allocator (greedy by priorityScore, then pack affordability)
  let remainingCash = availableCapital;
  const order = [...computed].sort((a, b) => b.priorityScore - a.priorityScore);

  for (const sku of order) {
    const rawItem = payload.items.find((i) => i.id === sku.id)!;
    const packCost = Math.max(0.01, rawItem.newInvoiceCostPerPack);
    if (remainingCash < packCost || sku.desiredPacksToRestock <= 0) continue;

    const affordablePacks = Math.min(
      sku.desiredPacksToRestock,
      Math.floor(remainingCash / packCost)
    );
    if (affordablePacks > 0) {
      sku.allocatedPacks = affordablePacks;
      sku.allocatedSpend = roundMoney(affordablePacks * packCost);
      sku.unfundedPacks = sku.desiredPacksToRestock - affordablePacks;
      remainingCash = roundMoney(remainingCash - sku.allocatedSpend);
    }
  }

  const totalRestockNeed = roundMoney(
    computed.reduce((sum, s) => sum + s.totalRestockNeed, 0)
  );
  const totalAllocatedSpend = roundMoney(
    computed.reduce((sum, s) => sum + s.allocatedSpend, 0)
  );
  const capitalShortfall = roundMoney(Math.max(0, totalRestockNeed - availableCapital));

  const estimatedMonthlyLeakageIfUnrepriced = roundMoney(
    computed.reduce((sum, s) => {
      if (s.replacementMarginPerUnit >= 0) return sum;
      const rawItem = payload.items.find((i) => i.id === s.id)!;
      return sum + Math.abs(s.replacementMarginPerUnit) * Math.max(0, rawItem.monthlyVelocityUnits);
    }, 0)
  );

  return {
    businessName,
    currencySymbol,
    availableWorkingCapital: availableCapital,
    targetMarginPct,
    totalRestockNeed,
    totalAllocatedSpend,
    capitalShortfall,
    remainingCash: roundMoney(remainingCash),
    capitalLossSkuCount: computed.filter(
      (s) => s.alert === "CAPITAL_LOSS_BELOW_REPLACEMENT"
    ).length,
    thinMarginSkuCount: computed.filter((s) => s.alert === "THIN_REPLACEMENT_MARGIN").length,
    healthySkuCount: computed.filter((s) => s.alert === "HEALTHY").length,
    estimatedMonthlyLeakageIfUnrepriced,
    items: computed,
  };
}
