export type MarginAlertStatus =
  | "CAPITAL_LOSS_BELOW_REPLACEMENT"
  | "THIN_REPLACEMENT_MARGIN"
  | "HEALTHY";

export interface InvoiceSkuInput {
  id: string;
  skuName: string;
  packUnit: string;
  unitsPerPack: number;
  previousCostPerPack: number;
  newInvoiceCostPerPack: number;
  currentRetailPricePerUnit: number;
  desiredPacksToRestock: number;
  monthlyVelocityUnits: number;
  neighborPricePerUnit?: number;
}

export interface AnalyzeRequestPayload {
  businessName?: string;
  currencySymbol?: string;
  availableWorkingCapital: number;
  targetMarginPct: number;
  roundingStep?: number;
  items: InvoiceSkuInput[];
}

export interface SkuAnalysisResult {
  id: string;
  skuName: string;
  packUnit: string;
  unitsPerPack: number;
  previousUnitCost: number;
  newUnitCost: number;
  supplierInflationPct: number;
  currentRetailPricePerUnit: number;
  historicalMarginPerUnit: number;
  replacementMarginPerUnit: number;
  replacementMarginPct: number;
  cashCollectedPerPack: number;
  replenishmentGapPerPack: number;
  alert: MarginAlertStatus;
  suggestedRetailPrice: number;
  priceIncreaseNeeded: number;
  desiredPacksToRestock: number;
  totalRestockNeed: number;
  allocatedPacks: number;
  allocatedSpend: number;
  unfundedPacks: number;
  priorityScore: number;
  neighborComparison?: {
    neighborPrice: number;
    status: "CAN_BEAT_OR_MATCH" | "MATCH_WITH_LOWER_PROFIT" | "NEIGHBOR_BELOW_COST";
    note: string;
  };
}

export interface CostLensSummary {
  businessName: string;
  currencySymbol: string;
  availableWorkingCapital: number;
  targetMarginPct: number;
  totalRestockNeed: number;
  totalAllocatedSpend: number;
  capitalShortfall: number;
  remainingCash: number;
  capitalLossSkuCount: number;
  thinMarginSkuCount: number;
  healthySkuCount: number;
  estimatedMonthlyLeakageIfUnrepriced: number;
  items: SkuAnalysisResult[];
}
