import type { AnalyzeRequestPayload } from "@/lib/contracts/costlens";

export interface InvoicePreset {
  id: string;
  label: string;
  rawInvoiceText: string;
  payload: AnalyzeRequestPayload;
}

export const INVOICE_PRESETS: InvoicePreset[] = [
  {
    id: "lagos-provision",
    label: "Lagos Provision Store",
    rawInvoiceText: `MUSHIN WHOLESALE DEPOT — INVOICE #MW-4821
1. Indomie Super Pack 70g | 20 cartons (40 packs/carton) | New: ₦14,800/carton (Prev: ₦11,200) | Shelf: ₦350/pack
2. Peak Evaporated Milk 160g | 15 cartons (24 tins/carton) | New: ₦25,200/carton (Prev: ₦21,600) | Shelf: ₦1,150/tin
3. Golden Penny Semovita 1kg | 18 bags (10 packs/bag) | New: ₦16,500/bag (Prev: ₦14,000) | Shelf: ₦1,750/pack
4. Devon King's Oil 1L | 12 cartons (12 bottles/carton) | New: ₦33,600/carton (Prev: ₦30,000) | Shelf: ₦3,300/bottle`,
    payload: {
      businessName: "Iya Bose Provision Store (Surulere)",
      currencySymbol: "₦",
      availableWorkingCapital: 650000,
      targetMarginPct: 15,
      roundingStep: 10,
      items: [
        {
          id: "sku-indomie",
          skuName: "Indomie Super Pack 70g",
          packUnit: "carton",
          unitsPerPack: 40,
          previousCostPerPack: 11200,
          newInvoiceCostPerPack: 14800,
          currentRetailPricePerUnit: 350,
          desiredPacksToRestock: 20,
          monthlyVelocityUnits: 1200,
        },
        {
          id: "sku-peak",
          skuName: "Peak Evaporated Milk 160g",
          packUnit: "carton",
          unitsPerPack: 24,
          previousCostPerPack: 21600,
          newInvoiceCostPerPack: 25200,
          currentRetailPricePerUnit: 1150,
          desiredPacksToRestock: 15,
          monthlyVelocityUnits: 480,
        },
        {
          id: "sku-semovita",
          skuName: "Golden Penny Semovita 1kg",
          packUnit: "bag",
          unitsPerPack: 10,
          previousCostPerPack: 14000,
          newInvoiceCostPerPack: 16500,
          currentRetailPricePerUnit: 1750,
          desiredPacksToRestock: 18,
          monthlyVelocityUnits: 360,
        },
        {
          id: "sku-oil",
          skuName: "Devon King's Oil 1L",
          packUnit: "carton",
          unitsPerPack: 12,
          previousCostPerPack: 30000,
          newInvoiceCostPerPack: 33600,
          currentRetailPricePerUnit: 3300,
          desiredPacksToRestock: 12,
          monthlyVelocityUnits: 220,
        },
      ],
    },
  },
  {
    id: "community-pharmacy",
    label: "Community Pharmacy",
    rawInvoiceText: `ISLAND PHARMA DISTRIBUTORS — INVOICE #IP-1094
1. Amoxicillin 500mg Caps | 25 boxes (100 caps/box) | New: ₦18,000/box (Prev: ₦13,500) | Shelf: ₦170/cap
2. Paracetamol 500mg | 30 boxes (96 tabs/box) | New: ₦5,760/box (Prev: ₦4,800) | Shelf: ₦80/tab
3. ORS Sachet Pack | 20 cartons (50 sachets/carton) | New: ₦12,500/carton (Prev: ₦10,500) | Shelf: ₦270/sachet`,
    payload: {
      businessName: "MedCare Pharmacy (Yaba)",
      currencySymbol: "₦",
      availableWorkingCapital: 480000,
      targetMarginPct: 20,
      roundingStep: 10,
      items: [
        {
          id: "sku-amox",
          skuName: "Amoxicillin 500mg Caps",
          packUnit: "box",
          unitsPerPack: 100,
          previousCostPerPack: 13500,
          newInvoiceCostPerPack: 18000,
          currentRetailPricePerUnit: 170,
          desiredPacksToRestock: 25,
          monthlyVelocityUnits: 2500,
        },
        {
          id: "sku-pcm",
          skuName: "Paracetamol 500mg",
          packUnit: "box",
          unitsPerPack: 96,
          previousCostPerPack: 4800,
          newInvoiceCostPerPack: 5760,
          currentRetailPricePerUnit: 80,
          desiredPacksToRestock: 30,
          monthlyVelocityUnits: 3200,
        },
        {
          id: "sku-ors",
          skuName: "ORS Sachet Pack",
          packUnit: "carton",
          unitsPerPack: 50,
          previousCostPerPack: 10500,
          newInvoiceCostPerPack: 12500,
          currentRetailPricePerUnit: 270,
          desiredPacksToRestock: 20,
          monthlyVelocityUnits: 900,
        },
      ],
    },
  },
];
