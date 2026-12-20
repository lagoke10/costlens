import type { InvoiceSkuInput } from "@/lib/contracts/costlens";

export function extractJsonArrayOrObject(raw: string): unknown {
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const firstBracket = cleaned.indexOf("[");
  const start =
    firstBrace === -1
      ? firstBracket
      : firstBracket === -1
        ? firstBrace
        : Math.min(firstBrace, firstBracket);

  if (start === -1) {
    throw new Error("No JSON found in extractor response");
  }

  const sliced = cleaned.slice(start).replace(/,\s*([}\]])/g, "$1");
  return JSON.parse(sliced);
}

/**
 * Deterministic fallback parser for structured / semi-structured invoice text lines,
 * e.g. "Indomie Super Pack 70g | 20 cartons (40 packs/carton) | New: ₦14,800/carton (Prev: ₦11,200) | Shelf: ₦350/pack"
 */
export function parseInvoiceTextDeterministic(rawText: string): InvoiceSkuInput[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 8 && /\d/.test(l));

  const parsed: InvoiceSkuInput[] = [];

  for (const line of lines) {
    if (
      /^(invoice|date|total|subtotal|depot|store|address|tel|phone|#)/i.test(
        line
      ) &&
      !line.includes("|")
    ) {
      continue;
    }

    const pipeParts = line.split("|").map((p) => p.trim());
    if (pipeParts.length >= 3) {
      const skuName = pipeParts[0].replace(/^\d+[.)]\s*/, "").trim();
      const qtyMatch = pipeParts[1].match(
        /(\d+)\s*(cartons?|bags?|boxes?|packs?|crates?)\s*(?:\((\d+)\s*[^)]+\))?/i
      );
      const newMatch = pipeParts[2].match(
        /(?:new|cost|price)?[^0-9]*([0-9,]+(?:\.\d+)?)/i
      );
      const prevMatch = pipeParts[2].match(/prev[^0-9]*([0-9,]+(?:\.\d+)?)/i);
      const shelfMatch = (pipeParts[3] || "").match(/([0-9,]+(?:\.\d+)?)/);

      if (skuName && newMatch) {
        const newCost = Number(newMatch[1].replace(/,/g, ""));
        const prevCost = prevMatch
          ? Number(prevMatch[1].replace(/,/g, ""))
          : Math.round(newCost * 0.85);
        const desiredPacks = qtyMatch ? Number(qtyMatch[1]) : 10;
        const unitsPerPack = qtyMatch?.[3] ? Number(qtyMatch[3]) : 1;
        const packUnit = qtyMatch?.[2]?.toLowerCase().replace(/s$/, "") || "carton";
        const retail = shelfMatch
          ? Number(shelfMatch[1].replace(/,/g, ""))
          : Math.round((newCost / unitsPerPack) * 1.1);

        parsed.push({
          id: `sku-${parsed.length + 1}`,
          skuName,
          packUnit,
          unitsPerPack,
          previousCostPerPack: prevCost,
          newInvoiceCostPerPack: newCost,
          currentRetailPricePerUnit: retail,
          desiredPacksToRestock: desiredPacks,
          monthlyVelocityUnits: desiredPacks * unitsPerPack * 2,
        });
      }
      continue;
    }

    // Comma-separated fallback: SKU, packUnit, unitsPerPack, prevPack, newPack, retail, desiredPacks
    const csv = line.split(",").map((c) => c.trim());
    if (csv.length >= 5 && !Number.isNaN(Number(csv[3].replace(/[₦$,]/g, "")))) {
      const unitsPerPack = Math.max(1, Number(csv[2]) || 1);
      const prevCost = Number(csv[3].replace(/[₦$,]/g, "")) || 0;
      const newCost = Number(csv[4].replace(/[₦$,]/g, "")) || 0;
      const retail = Number((csv[5] || "0").replace(/[₦$,]/g, "")) || 0;
      const desired = Number((csv[6] || "10").replace(/[₦$,]/g, "")) || 10;
      if (newCost > 0) {
        parsed.push({
          id: `sku-${parsed.length + 1}`,
          skuName: csv[0].replace(/^\d+[.)]\s*/, ""),
          packUnit: csv[1] || "carton",
          unitsPerPack,
          previousCostPerPack: prevCost,
          newInvoiceCostPerPack: newCost,
          currentRetailPricePerUnit: retail,
          desiredPacksToRestock: desired,
          monthlyVelocityUnits: desired * unitsPerPack * 2,
        });
      }
    }
  }

  return parsed;
}

export async function extractInvoiceWithAI(params: {
  rawText?: string;
  imageDataUrl?: string;
}): Promise<{ items: InvoiceSkuInput[]; provider: string }> {
  const systemPrompt = `You extract supplier invoice line items into strict JSON.
Return ONLY a JSON object with shape:
{
  "items": [
    {
      "skuName": "string",
      "packUnit": "carton" | "bag" | "box" | "pack" | "unit",
      "unitsPerPack": number,
      "previousCostPerPack": number,
      "newInvoiceCostPerPack": number,
      "currentRetailPricePerUnit": number,
      "desiredPacksToRestock": number,
      "monthlyVelocityUnits": number
    }
  ]
}
If previousCostPerPack or currentRetailPricePerUnit is missing on the invoice, estimate conservatively (previousCostPerPack = 0.88 * newInvoiceCostPerPack, currentRetailPricePerUnit = round(newUnitCost * 1.1)).`;

  const userContent: unknown = params.imageDataUrl
    ? [
        {
          type: "text",
          text: "Extract every supplier invoice item, pack count, units per pack, and wholesale price from this invoice image.",
        },
        { type: "image_url", image_url: { url: params.imageDataUrl } },
      ]
    : `Extract supplier invoice items from:\n${params.rawText || ""}`;

  if (process.env.GROQ_API_KEY) {
    const model = params.imageDataUrl
      ? "meta-llama/llama-4-scout-17b-16e-instruct"
      : "openai/gpt-oss-120b";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const raw = String(data?.choices?.[0]?.message?.content || "");
      const parsed = extractJsonArrayOrObject(raw) as { items?: InvoiceSkuInput[] };
      if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
        return {
          items: parsed.items.map((it, idx) => ({
            ...it,
            id: `sku-${idx + 1}`,
          })),
          provider: params.imageDataUrl ? "Groq Vision" : "Groq LLM",
        };
      }
    }
  }

  if (process.env.OPENROUTER_API_KEY) {
    const model = params.imageDataUrl
      ? "google/gemma-3-27b-it:free"
      : "openrouter/free";
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const raw = String(data?.choices?.[0]?.message?.content || "");
      const parsed = extractJsonArrayOrObject(raw) as { items?: InvoiceSkuInput[] };
      if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
        return {
          items: parsed.items.map((it, idx) => ({
            ...it,
            id: `sku-${idx + 1}`,
          })),
          provider: params.imageDataUrl ? "OpenRouter Vision" : "OpenRouter LLM",
        };
      }
    }
  }

  throw new Error("NO_EXTRACTION_PROVIDER");
}
