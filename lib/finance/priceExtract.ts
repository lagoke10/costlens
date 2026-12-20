export function extractRealisticUnitPrices(
  text: string,
  unitCost?: number
): number[] {
  // Match explicit currency prefixes (avoid matching stray letters like "in 1L")
  const matches = text.match(
    /(?:₦|NGN\s*|\$|₵|KSh\s*|(?<![a-zA-Z])N\s*)(?=\d)([0-9][0-9,]*(?:\.[0-9]{1,2})?)/g
  );
  if (!matches) return [];

  const minBound = unitCost ? Math.max(20, unitCost * 0.5) : 50;
  const maxBound = unitCost ? unitCost * 3.2 : 500_000;

  const nums: number[] = [];
  for (const m of matches) {
    const cleaned = m.replace(/[^0-9.]/g, "");
    const val = Number(cleaned);
    if (Number.isFinite(val) && val >= minBound && val <= maxBound) {
      nums.push(Math.round(val));
    }
  }
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}
