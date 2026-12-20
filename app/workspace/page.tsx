"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { analyzeCostLens } from "@/lib/finance/engine";
import { INVOICE_PRESETS } from "@/lib/samples/invoices";
import type { CostLensSummary, InvoiceSkuInput } from "@/lib/contracts/costlens";

const STORAGE_KEY = "costlens_draft_v1";
const MARKET_AREAS = ["Surulere", "Mushin", "Yaba", "Ikeja", "Wuse", "Aba", "Other"];
const RADIUS_OPTIONS = [2, 5, 10, 25];

interface AreaReport {
  id: string;
  area: string;
  skuName: string;
  currencySymbol: string;
  pricePerUnit: number;
  reportedAt: string;
  distanceKm?: number;
}

interface DeviceLocation {
  lat: number;
  lng: number;
  label: string;
}

interface LookupResult {
  mode: "live_web_search" | "manual_links";
  typicalPrice: number | null;
  note: string;
  sources: Array<{
    title: string;
    domain: string;
    url: string;
    unitPrice?: number;
  }>;
  quickLinks: Array<{ label: string; url: string }>;
}

function formatMoney(symbol: string, value: number): string {
  const abs = Math.abs(Math.round(value)).toLocaleString("en-NG");
  return value < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`;
}

export default function WorkspacePage() {
  const defaultPreset = INVOICE_PRESETS[0];

  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [businessName, setBusinessName] = useState(
    defaultPreset.payload.businessName || "My Retail Store"
  );
  const [currencySymbol, setCurrencySymbol] = useState("₦");
  const [availableCapital, setAvailableCapital] = useState(
    defaultPreset.payload.availableWorkingCapital
  );
  const [targetMarginPct, setTargetMarginPct] = useState(
    defaultPreset.payload.targetMarginPct
  );
  const [items, setItems] = useState<InvoiceSkuInput[]>(
    defaultPreset.payload.items
  );

  const [inputTab, setInputTab] = useState<"quick-add" | "upload" | "paste">(
    "quick-add"
  );
  const [qaName, setQaName] = useState("");
  const [qaPackUnit, setQaPackUnit] = useState("carton");
  const [qaUnitsPerPack, setQaUnitsPerPack] = useState("40");
  const [qaOldPack, setQaOldPack] = useState("");
  const [qaNewPack, setQaNewPack] = useState("");
  const [qaRetailPrice, setQaRetailPrice] = useState("");
  const [qaDesiredPacks, setQaDesiredPacks] = useState("10");

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [rawInvoiceText, setRawInvoiceText] = useState(
    defaultPreset.rawInvoiceText
  );
  const [extracting, setExtracting] = useState(false);
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedArea, setSelectedArea] = useState("Surulere");
  const [areaReports, setAreaReports] = useState<AreaReport[]>([]);
  const [deviceLoc, setDeviceLoc] = useState<DeviceLocation | null>(null);
  const [radiusKm, setRadiusKm] = useState(10);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [locQuery, setLocQuery] = useState("");
  const [locSearching, setLocSearching] = useState(false);
  const [locResults, setLocResults] = useState<DeviceLocation[]>([]);
  const [lookupLoadingId, setLookupLoadingId] = useState<string | null>(null);
  const [lookupBySku, setLookupBySku] = useState<Record<string, LookupResult>>({});
  const [copiedWa, setCopiedWa] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as {
        businessName?: string;
        availableCapital?: number;
        targetMarginPct?: number;
        items?: InvoiceSkuInput[];
      };
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        if (parsed.businessName) setBusinessName(parsed.businessName);
        if (typeof parsed.availableCapital === "number") {
          setAvailableCapital(parsed.availableCapital);
        }
        if (typeof parsed.targetMarginPct === "number") {
          setTargetMarginPct(parsed.targetMarginPct);
        }
        setItems(parsed.items);
      }
    } catch {
      // ignore invalid saved state
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ businessName, availableCapital, targetMarginPct, items })
      );
    } catch {
      // ignore quota errors
    }
  }, [businessName, availableCapital, targetMarginPct, items]);

  const summary: CostLensSummary = analyzeCostLens({
    businessName,
    currencySymbol,
    availableWorkingCapital: availableCapital,
    targetMarginPct,
    roundingStep: 10,
    items:
      items.length > 0
        ? items
        : [
            {
              id: "empty-1",
              skuName: "Sample Item",
              packUnit: "carton",
              unitsPerPack: 1,
              previousCostPerPack: 1000,
              newInvoiceCostPerPack: 1000,
              currentRetailPricePerUnit: 1200,
              desiredPacksToRestock: 0,
              monthlyVelocityUnits: 10,
            },
          ],
  });

  const firstLossItem = summary.items.find(
    (i) => i.alert === "CAPITAL_LOSS_BELOW_REPLACEMENT"
  );

  const handleLoadPreset = (id: string) => {
    const found = INVOICE_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActivePresetId(id);
    setBusinessName(found.payload.businessName || "Retail Store");
    setAvailableCapital(found.payload.availableWorkingCapital);
    setTargetMarginPct(found.payload.targetMarginPct);
    setItems(found.payload.items);
    setRawInvoiceText(found.rawInvoiceText);
    setEditingRowId(null);
    setError(null);
    setExtractNote(null);
  };

  const handleExtractText = async () => {
    setError(null);
    setExtractNote(null);
    setExtracting(true);
    try {
      const res = await fetch("/api/extract-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: rawInvoiceText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "Could not extract invoice text.");
        return;
      }
      if (Array.isArray(data.items) && data.items.length > 0) {
        setActivePresetId("custom");
        setItems(data.items);
        setInputTab("quick-add");
        setExtractNote(
          `Extracted ${data.items.length} items via ${data.provider}.`
        );
      }
    } catch {
      setError("Network error while extracting invoice.");
    } finally {
      setExtracting(false);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setExtractNote(null);
    setExtracting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/extract-invoice", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || "Could not extract uploaded invoice.");
        return;
      }
      if (Array.isArray(data.items) && data.items.length > 0) {
        setActivePresetId("custom");
        setItems(data.items);
        setExtractNote(
          `Loaded ${data.items.length} items from ${file.name}.`
        );
      }
    } catch {
      setError("Failed to upload invoice file.");
    } finally {
      setExtracting(false);
    }
  };

  const updateItem = (
    id: string,
    field: keyof InvoiceSkuInput,
    value: string | number
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleQuickAdd = () => {
    setError(null);
    const name = qaName.trim();
    const newPack = Number(qaNewPack);
    const retail = Number(qaRetailPrice);
    const units = Math.max(1, Math.round(Number(qaUnitsPerPack) || 1));
    const oldPack = qaOldPack.trim() ? Number(qaOldPack) : newPack;
    const packs = Math.max(1, Math.round(Number(qaDesiredPacks) || 1));

    if (!name || Number.isNaN(newPack) || newPack <= 0 || Number.isNaN(retail)) {
      setError("Enter product name, today's pack price, and selling price.");
      return;
    }

    const newItem: InvoiceSkuInput = {
      id: `sku-${Date.now()}`,
      skuName: name,
      packUnit: qaPackUnit,
      unitsPerPack: units,
      previousCostPerPack: Math.max(0, oldPack),
      newInvoiceCostPerPack: newPack,
      currentRetailPricePerUnit: Math.max(0, retail),
      desiredPacksToRestock: packs,
      monthlyVelocityUnits: packs * units * 2,
    };

    setActivePresetId("custom");
    setItems((prev) => [newItem, ...prev]);
    setQaName("");
    setQaOldPack("");
    setQaNewPack("");
    setQaRetailPrice("");
    setExtractNote(`Added "${name}" to your restock list.`);
  };

  const handleStartFresh = () => {
    setActivePresetId("custom");
    setItems([]);
    setExtractNote("Cleared sample items. Add your first product above.");
    setError(null);
  };

  const addEmptyRow = () => {
    const id = `sku-${Date.now()}`;
    setItems((prev) => [
      ...prev,
      {
        id,
        skuName: "New Product",
        packUnit: "carton",
        unitsPerPack: 12,
        previousCostPerPack: 10000,
        newInvoiceCostPerPack: 12000,
        currentRetailPricePerUnit: 1100,
        desiredPacksToRestock: 10,
        monthlyVelocityUnits: 120,
      },
    ]);
    setEditingRowId(id);
  };

  const removeRow = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((i) => i.id !== id) : prev));
    if (editingRowId === id) setEditingRowId(null);
  };

  const refreshAreaReports = () => {
    const url = deviceLoc
      ? `/api/area-prices?lat=${deviceLoc.lat}&lng=${deviceLoc.lng}&radiusKm=${radiusKm}`
      : `/api/area-prices?area=${encodeURIComponent(selectedArea)}`;
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.reports)) setAreaReports(d.reports);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshAreaReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedArea, deviceLoc, radiusKm]);

  const handleSearchLocation = async () => {
    const q = locQuery.trim();
    if (q.length < 2) {
      setLocError("Type at least 2 letters of your area or market.");
      return;
    }
    setLocError(null);
    setLocSearching(true);
    try {
      const res = await fetch(`/api/geocode-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) {
        setLocError(data?.message || "Could not search location.");
        return;
      }
      const list: DeviceLocation[] = Array.isArray(data?.results) ? data.results : [];
      setLocResults(list);
      if (list.length === 0) {
        setLocError(`No matches found for "${q}". Try adding city or state.`);
      }
    } catch {
      setLocError("Network error while searching location.");
    } finally {
      setLocSearching(false);
    }
  };

  const handleSelectSearchedLocation = (loc: DeviceLocation) => {
    setDeviceLoc(loc);
    setSelectedArea(loc.label.split(",")[0] || "Other");
    setLocResults([]);
    setLocQuery("");
    setLocError(null);
  };

  const handleLookupOnlinePrice = async (
    skuId: string,
    productName: string,
    unitCost: number
  ) => {
    setLookupLoadingId(skuId);
    try {
      const res = await fetch("/api/price-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName,
          area: deviceLoc?.label || selectedArea,
          currencySymbol,
          unitCost,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setLookupBySku((prev) => ({
          ...prev,
          [skuId]: {
            mode: data.mode,
            typicalPrice:
              typeof data.typicalPrice === "number" ? data.typicalPrice : null,
            note: data.note,
            sources: Array.isArray(data.sources) ? data.sources : [],
            quickLinks: Array.isArray(data.quickLinks) ? data.quickLinks : [],
          },
        }));
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLookupLoadingId(null);
    }
  };

  const handleUseMyLocation = () => {
    setLocError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocError("Your browser does not support location. Pick your area instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let label = `Near ${lat.toFixed(2)}, ${lng.toFixed(2)}`;
        try {
          const res = await fetch(`/api/reverse-geocode?lat=${lat}&lng=${lng}`);
          const data = await res.json();
          if (data?.label) label = data.label;
        } catch {
          // keep coordinate label
        }
        setDeviceLoc({ lat, lng, label });
        setSelectedArea(label.split(",")[0] || "Other");
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Pick your area from the list instead."
            : "Could not get your location. Pick your area from the list instead."
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const handleShareNeighborPrice = async (skuName: string, price: number) => {
    if (!price || price <= 0) return;
    try {
      const res = await fetch("/api/area-prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          area: deviceLoc?.label || selectedArea,
          skuName,
          currencySymbol,
          pricePerUnit: price,
          ...(deviceLoc ? { lat: deviceLoc.lat, lng: deviceLoc.lng } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data?.report) {
        refreshAreaReports();
        setExtractNote(`Shared ${skuName} (${formatMoney(currencySymbol, price)}) to ${selectedArea} board.`);
      }
    } catch {
      // ignore
    }
  };

  const handleCopyWhatsApp = async () => {
    const lines = summary.items
      .filter((i) => i.allocatedPacks > 0)
      .map(
        (i) =>
          `• ${i.skuName}: ${i.allocatedPacks} ${i.packUnit}${i.allocatedPacks > 1 ? "s" : ""} (${formatMoney(currencySymbol, i.allocatedSpend)})`
      );
    const msg = [
      `*Restock Order (${businessName} · ${selectedArea})*`,
      ...(lines.length > 0 ? lines : ["No items funded within current cash limit."]),
      `Total Cash: ${formatMoney(currencySymbol, summary.totalAllocatedSpend)}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Product",
      "Pack Unit",
      "Units/Pack",
      "Prev Unit Cost",
      "New Unit Cost",
      "Current Shelf Price",
      "Real Margin/Unit",
      "Alert",
      "Suggested Price",
      "Desired Packs",
      "Buy Now Packs",
      "Allocated Spend",
    ].join(",");

    const rows = summary.items.map((i) =>
      [
        `"${i.skuName.replace(/"/g, '""')}"`,
        i.packUnit,
        i.unitsPerPack,
        i.previousUnitCost,
        i.newUnitCost,
        i.currentRetailPricePerUnit,
        i.replacementMarginPerUnit,
        i.alert,
        i.suggestedRetailPrice,
        i.desiredPacksToRestock,
        i.allocatedPacks,
        i.allocatedSpend,
      ].join(",")
    );

    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "costlens-restock-plan.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-slate-900"
          >
            <img
              src="/logo.jpg"
              alt="CostLens logo"
              className="h-7 w-7 rounded-md border border-slate-200 object-cover"
            />
            <span>CostLens</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copiedWa ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5 text-emerald-700" />
              )}
              <span>{copiedWa ? "Copied!" : "WhatsApp Order"}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <Link
              href="/"
              className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Overview</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 overflow-x-hidden px-4 py-6 sm:px-6 sm:py-8">
        {/* Step 1: Easy Goods Entry & Budget Bar */}
        <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          {/* Top Row: Input Mode Tabs + Quick Samples */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {(
                [
                  { id: "quick-add", label: "+ Add Goods" },
                  { id: "upload", label: "Snap / Upload Receipt" },
                  { id: "paste", label: "Paste WhatsApp List" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInputTab(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    inputTab === tab.id
                      ? "bg-emerald-800 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-400">
                Try sample:
              </span>
              {INVOICE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleLoadPreset(p.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    activePresetId === p.id
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-rose-700"
                >
                  Clear List
                </button>
              )}
            </div>
          </div>

          {/* Tab 1: Guided Quick-Add Goods Form (Built for Market Sellers) */}
          {inputTab === "quick-add" && (
            <div className="mt-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                <div className="col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600">
                    Product Name
                  </label>
                  <input
                    type="text"
                    value={qaName}
                    onChange={(e) => setQaName(e.target.value)}
                    placeholder="e.g. Indomie Super Pack"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Pack Type
                  </label>
                  <select
                    value={qaPackUnit}
                    onChange={(e) => setQaPackUnit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="carton">Carton</option>
                    <option value="bag">Bag</option>
                    <option value="box">Box</option>
                    <option value="crate">Crate</option>
                    <option value="pack">Pack</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Pieces Inside
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qaUnitsPerPack}
                    onChange={(e) => setQaUnitsPerPack(e.target.value)}
                    placeholder="40"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Old Pack ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={qaOldPack}
                    onChange={(e) => setQaOldPack(e.target.value)}
                    placeholder="11200"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Today&apos;s Pack ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qaNewPack}
                    onChange={(e) => setQaNewPack(e.target.value)}
                    placeholder="14800"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Sell Price / Piece
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={qaRetailPrice}
                    onChange={(e) => setQaRetailPrice(e.target.value)}
                    placeholder="350"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600">
                    How many {qaPackUnit}s to buy?
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qaDesiredPacks}
                    onChange={(e) => setQaDesiredPacks(e.target.value)}
                    className="w-20 rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product to List
                </button>
              </div>
            </div>
          )}

          {/* Tab 2: Snap / Upload Photo or PDF */}
          {inputTab === "upload" && (
            <div className="mt-4">
              <input
                ref={fileRef}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt"
                className="hidden"
                onChange={(e) => void handleFileUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => fileRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-7 text-center transition hover:border-emerald-600 hover:bg-emerald-50/30 disabled:opacity-50"
              >
                {extracting ? (
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                ) : (
                  <Upload className="h-6 w-6 text-emerald-700" />
                )}
                <span className="text-sm font-semibold text-slate-800">
                  {extracting
                    ? "Reading supplier invoice..."
                    : "Click to snap or upload supplier receipt (Photo, PDF, CSV)"}
                </span>
                <span className="text-xs text-slate-500">
                  CostLens reads the cartons, quantities, and wholesale prices automatically.
                </span>
              </button>
            </div>
          )}

          {/* Tab 3: Paste WhatsApp / Supplier Price List */}
          {inputTab === "paste" && (
            <div className="mt-4">
              <textarea
                rows={4}
                value={rawInvoiceText}
                onChange={(e) => setRawInvoiceText(e.target.value)}
                placeholder="Paste a supplier price list from WhatsApp or notes, e.g.:&#10;Indomie Super Pack 70g | 20 cartons (40 packs/carton) | New: 14800 (Prev: 11200) | Shelf: 350"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
              />
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  disabled={extracting || rawInvoiceText.trim().length < 10}
                  onClick={() => void handleExtractText()}
                  className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {extracting ? "Reading..." : "Extract Goods"}
                </button>
              </div>
            </div>
          )}

          {(error || extractNote) && (
            <p
              className={`mt-3 text-xs font-medium ${
                error ? "text-rose-700" : "text-emerald-800"
              }`}
            >
              {error || extractNote}
            </p>
          )}

          {/* Clean 3-Control Budget & Location Strip */}
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">
                How much cash do you have to buy goods?
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-semibold text-slate-800 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="₦">₦</option>
                  <option value="$">$</option>
                  <option value="₵">₵</option>
                  <option value="KSh">KSh</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={availableCapital}
                  onChange={(e) =>
                    setAvailableCapital(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Profit you want on each item</span>
                <span className="font-mono text-sm font-bold text-emerald-800">
                  {targetMarginPct}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={40}
                step={1}
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(Number(e.target.value))}
                className="mt-3.5 w-full accent-emerald-700"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600">
                <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                Compare prices near you
              </label>
              {deviceLoc ? (
                <div className="mt-1.5 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                      {deviceLoc.label}
                    </span>
                    <select
                      value={radiusKm}
                      onChange={(e) => setRadiusKm(Number(e.target.value))}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-slate-800 focus:border-emerald-700 focus:outline-none"
                    >
                      {RADIUS_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r} km
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeviceLoc(null);
                      setLocError(null);
                    }}
                    className="cursor-pointer text-[11px] font-medium text-slate-500 hover:text-emerald-800 hover:underline"
                  >
                    Wrong location? Search manually
                  </button>
                </div>
              ) : (
                <div className="mt-1.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={locating}
                      onClick={handleUseMyLocation}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {locating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5" />
                      )}
                      {locating ? "Finding..." : "Use My Location"}
                    </button>
                    <select
                      value={selectedArea}
                      onChange={(e) => setSelectedArea(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {MARKET_AREAS.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={locQuery}
                      onChange={(e) => setLocQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSearchLocation();
                        }
                      }}
                      placeholder="Or search area (e.g. Wuse Market, Abuja)"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={locSearching}
                      onClick={() => void handleSearchLocation()}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {locSearching ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Search className="h-3 w-3" />
                      )}
                      Find
                    </button>
                  </div>
                  {locResults.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm">
                      {locResults.map((r, idx) => (
                        <button
                          key={`${r.lat}-${r.lng}-${idx}`}
                          type="button"
                          onClick={() => handleSelectSearchedLocation(r)}
                          className="block w-full cursor-pointer border-b border-slate-100 px-3 py-2 text-left text-xs text-slate-700 last:border-b-0 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {locError && (
                <p className="mt-1 text-[11px] text-rose-700">{locError}</p>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            {areaReports.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700">
                  {deviceLoc
                    ? `Prices shared within ${radiusKm} km:`
                    : `Prices shared in ${selectedArea}:`}
                </span>
                {areaReports.slice(0, 6).map((rep) => (
                  <span
                    key={rep.id}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700"
                  >
                    {rep.skuName}:{" "}
                    <strong className="font-mono">
                      {formatMoney(rep.currencySymbol, rep.pricePerUnit)}
                    </strong>
                    {typeof rep.distanceKm === "number" && (
                      <span className="text-slate-400"> · {rep.distanceKm} km away</span>
                    )}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-slate-500">
                {deviceLoc
                  ? `No shop prices shared within ${radiusKm} km yet. Type a nearby shop's price on any item below and tap Share to start your area board.`
                  : `No prices shared in ${selectedArea} yet. Tap "Use My Location" or share a nearby shop's price below.`}
              </p>
            )}
          </div>
        </section>

        {/* Step 2: Plain-English Action Verdict */}
        <section
          className={`rounded-2xl border p-5 shadow-xs sm:p-6 ${
            summary.capitalLossSkuCount > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-emerald-200 bg-emerald-50/70"
          }`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {businessName} · Quick Summary
              </p>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                {firstLossItem
                  ? `Warning: You are losing ${formatMoney(
                      currencySymbol,
                      Math.abs(firstLossItem.replacementMarginPerUnit)
                    )} on every ${firstLossItem.skuName} you sell!`
                  : "Good news: None of your items are selling at a loss."}
              </h1>
              <p className="text-sm text-slate-600">
                {firstLossItem
                  ? `Change ${firstLossItem.skuName} price from ${formatMoney(
                      currencySymbol,
                      firstLossItem.currentRetailPricePerUnit
                    )} to ${formatMoney(
                      currencySymbol,
                      firstLossItem.suggestedRetailPrice
                    )} so you don't lose ${formatMoney(
                      currencySymbol,
                      summary.estimatedMonthlyLeakageIfUnrepriced
                    )} this month. `
                  : ""}
                Your {formatMoney(currencySymbol, availableCapital)} cash can buy{" "}
                <span className="font-semibold text-slate-900">
                  {formatMoney(currencySymbol, summary.totalAllocatedSpend)}
                </span>{" "}
                worth of goods today.
              </p>
            </div>

            <div className="flex shrink-0 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-center">
                <p className="font-mono text-[10px] uppercase text-slate-400">
                  Cash to Spend
                </p>
                <p className="font-mono text-base font-bold text-emerald-800">
                  {formatMoney(currencySymbol, summary.totalAllocatedSpend)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-center">
                <p className="font-mono text-[10px] uppercase text-slate-400">
                  Extra Cash Needed
                </p>
                <p
                  className={`font-mono text-base font-bold ${
                    summary.capitalShortfall > 0
                      ? "text-amber-700"
                      : "text-emerald-700"
                  }`}
                >
                  {formatMoney(currencySymbol, summary.capitalShortfall)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Step 3: Clean Plain-English Item Cards (Edit on Click) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                What to Change &amp; What to Buy ({summary.items.length} products)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                For each item: check today&apos;s supplier cost, update your selling price, and see how many packs your budget can buy.
              </p>
            </div>
            <button
              type="button"
              onClick={addEmptyRow}
              className="no-print inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {summary.items.map((res) => {
              const raw = items.find((i) => i.id === res.id);
              if (!raw) return null;
              const isLoss = res.alert === "CAPITAL_LOSS_BELOW_REPLACEMENT";
              const isThin = res.alert === "THIN_REPLACEMENT_MARGIN";
              const isEditing = editingRowId === res.id;
              const needsPriceRaise = res.priceIncreaseNeeded > 0;

              return (
                <div
                  key={res.id}
                  className={`rounded-xl border p-4 sm:p-5 ${
                    isLoss
                      ? "border-rose-200 bg-rose-50/30"
                      : isThin
                        ? "border-amber-200 bg-amber-50/20"
                        : "border-slate-200 bg-slate-50/30"
                  }`}
                >
                  {/* Row Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {res.skuName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                        {res.unitsPerPack} units / {res.packUnit}
                      </span>
                      {res.supplierInflationPct > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                          <TrendingUp className="h-3 w-3" />
                          Supplier +{Math.round(res.supplierInflationPct)}%
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isLoss
                            ? "bg-rose-100 text-rose-800"
                            : isThin
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {isLoss ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {isLoss
                          ? `Losing ${formatMoney(
                              currencySymbol,
                              Math.abs(res.replacementMarginPerUnit)
                            )} per piece`
                          : isThin
                            ? `Small profit (${res.replacementMarginPct}%)`
                            : `Good profit (${res.replacementMarginPct}%)`}
                      </span>
                    </div>

                    <div className="no-print flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingRowId(isEditing ? null : res.id)
                        }
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          isEditing
                            ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <Pencil className="h-3 w-3" />
                        {isEditing ? "Done" : "Edit"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRow(res.id)}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:text-rose-600"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 3 Clear Plain-English Cards */}
                  <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        1. Cost per piece
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {formatMoney(currencySymbol, res.newUnitCost)}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          (was {formatMoney(currencySymbol, res.previousUnitCost)})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        1 {res.packUnit} today:{" "}
                        {formatMoney(currencySymbol, raw.newInvoiceCostPerPack)}
                      </p>
                    </div>

                    <div
                      className={`rounded-lg border p-3 ${
                        isLoss
                          ? "border-rose-200 bg-white"
                          : "border-slate-200/80 bg-white"
                      }`}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        2. New selling price
                      </p>
                      <p className="mt-1 text-sm font-bold text-emerald-800">
                        {needsPriceRaise
                          ? `Change ${formatMoney(
                              currencySymbol,
                              res.currentRetailPricePerUnit
                            )} → ${formatMoney(
                              currencySymbol,
                              res.suggestedRetailPrice
                            )}`
                          : `Keep at ${formatMoney(
                              currencySymbol,
                              res.currentRetailPricePerUnit
                            )}`}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {isLoss
                          ? `Right now you lose ${formatMoney(
                              currencySymbol,
                              Math.abs(res.replacementMarginPerUnit)
                            )} on every piece`
                          : `Profit now: ${formatMoney(
                              currencySymbol,
                              res.replacementMarginPerUnit
                            )} per piece`}
                      </p>
                      <div className="no-print mt-2.5 border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          disabled={lookupLoadingId === res.id}
                          onClick={() =>
                            void handleLookupOnlinePrice(
                              res.id,
                              res.skuName,
                              res.newUnitCost
                            )
                          }
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60"
                        >
                          {lookupLoadingId === res.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Search className="h-3.5 w-3.5" />
                          )}
                          {lookupLoadingId === res.id
                            ? "Checking nearby prices..."
                            : "Check nearby selling price"}
                        </button>
                      </div>
                      {res.neighborComparison && (
                        <p
                          className={`mt-2 text-xs font-medium ${
                            res.neighborComparison.status === "NEIGHBOR_BELOW_COST"
                              ? "text-rose-700"
                              : res.neighborComparison.status === "CAN_BEAT_OR_MATCH"
                                ? "text-emerald-700"
                                : "text-amber-800"
                          }`}
                        >
                          {res.neighborComparison.note}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        3. How many to buy
                      </p>
                      {res.allocatedPacks > 0 ? (
                        <>
                          <p className="mt-1 text-sm font-bold text-slate-900">
                            Buy {res.allocatedPacks} {res.packUnit}
                            {res.allocatedPacks > 1 ? "s" : ""}{" "}
                            <span className="font-mono text-xs font-semibold text-emerald-800">
                              ({formatMoney(currencySymbol, res.allocatedSpend)})
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {res.unfundedPacks > 0
                              ? `${res.unfundedPacks} more ${res.packUnit}s wait for next cash`
                              : `Enough cash for all ${res.desiredPacksToRestock} ${res.packUnit}s`}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="mt-1 text-sm font-bold text-amber-700">
                            Wait — cash finished above
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Needed {res.desiredPacksToRestock} {res.packUnit}s (
                            {formatMoney(currencySymbol, res.totalRestockNeed)})
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Clean Full-Width Nearby Price Check Panel */}
                  {lookupBySku[res.id] && (
                    <div className="no-print mt-3 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            Nearby Market Price Check ({deviceLoc?.label || selectedArea})
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {lookupBySku[res.id].note}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setLookupBySku((prev) => {
                              const next = { ...prev };
                              delete next[res.id];
                              return next;
                            })
                          }
                          className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                        >
                          Close
                        </button>
                      </div>

                      {lookupBySku[res.id].typicalPrice !== null && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                          <span className="text-xs text-emerald-950">
                            Typical online price found:{" "}
                            <strong className="font-mono text-sm">
                              {formatMoney(
                                currencySymbol,
                                lookupBySku[res.id].typicalPrice!
                              )}
                            </strong>{" "}
                            / piece
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const foundPrice = lookupBySku[res.id].typicalPrice!;
                              setItems((prev) =>
                                prev.map((it) =>
                                  it.id === res.id
                                    ? { ...it, neighborPricePerUnit: foundPrice }
                                    : it
                                )
                              );
                            }}
                            className="cursor-pointer rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Compare with{" "}
                            {formatMoney(
                              currencySymbol,
                              lookupBySku[res.id].typicalPrice!
                            )}
                          </button>
                        </div>
                      )}

                      {lookupBySku[res.id].sources.length > 0 && (
                        <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200/80">
                          {lookupBySku[res.id].sources.map((src, i) => (
                            <a
                              key={i}
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition hover:bg-slate-50"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-slate-900">
                                  {src.title}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {src.domain}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {typeof src.unitPrice === "number" && (
                                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                                    {formatMoney(currencySymbol, src.unitPrice)}
                                  </span>
                                )}
                                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                              </div>
                            </a>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">
                            Check directly:
                          </span>
                          {lookupBySku[res.id].quickLinks.map((lnk) => (
                            <a
                              key={lnk.label}
                              href={lnk.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-900"
                            >
                              {lnk.label}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={raw.neighborPricePerUnit ?? ""}
                            onChange={(e) => {
                              const v = e.target.value.trim();
                              setItems((prev) =>
                                prev.map((it) =>
                                  it.id === res.id
                                    ? {
                                        ...it,
                                        neighborPricePerUnit: v
                                          ? Math.max(0, Number(v) || 0)
                                          : undefined,
                                      }
                                    : it
                                )
                              );
                            }}
                            placeholder="Test custom price..."
                            className="w-36 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800 focus:border-emerald-700 focus:bg-white focus:outline-none"
                          />
                          {typeof raw.neighborPricePerUnit === "number" &&
                            raw.neighborPricePerUnit > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleShareNeighborPrice(
                                    res.skuName,
                                    raw.neighborPricePerUnit!
                                  )
                                }
                                className="cursor-pointer rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Share
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  )}

                  {isEditing && (
                    <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[11px] text-slate-500">
                          Product Name
                        </label>
                        <input
                          type="text"
                          value={raw.skuName}
                          onChange={(e) =>
                            updateItem(res.id, "skuName", e.target.value)
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Units / {raw.packUnit}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={raw.unitsPerPack}
                          onChange={(e) =>
                            updateItem(
                              res.id,
                              "unitsPerPack",
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Old Pack ({currencySymbol})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={raw.previousCostPerPack}
                          onChange={(e) =>
                            updateItem(
                              res.id,
                              "previousCostPerPack",
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          New Pack ({currencySymbol})
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={raw.newInvoiceCostPerPack}
                          onChange={(e) =>
                            updateItem(
                              res.id,
                              "newInvoiceCostPerPack",
                              Math.max(1, Number(e.target.value) || 1)
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Shelf Price
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={raw.currentRetailPricePerUnit}
                          onChange={(e) =>
                            updateItem(
                              res.id,
                              "currentRetailPricePerUnit",
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Need ({raw.packUnit}s)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={raw.desiredPacksToRestock}
                          onChange={(e) =>
                            updateItem(
                              res.id,
                              "desiredPacksToRestock",
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
