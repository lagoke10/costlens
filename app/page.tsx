import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  FileSpreadsheet,
  TrendingUp,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-900"
          >
            <img
              src="/logo.jpg"
              alt="CostLens logo"
              className="h-8 w-8 rounded-lg border border-slate-200 object-cover"
            />
            <span className="text-lg">CostLens</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#problem" className="hover:text-slate-900">
              The Problem
            </a>
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
          </nav>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            Open Workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-6 md:pb-24 md:pt-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
              <TrendingUp className="h-3.5 w-3.5" />
              Replacement-Cost &amp; Restock Engine
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Catch silent inventory losses{" "}
              <span className="text-emerald-800">before your next restock.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Shop owners think they made profit until the new supplier invoice arrives
              and their cash cannot buy back the same carton. Upload an invoice photo, PDF,
              or sample—CostLens normalizes cartons, flags below-replacement pricing, and
              allocates limited restock cash deterministically.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/workspace"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
              >
                Analyze an Invoice (No Login)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                How it works
              </a>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Built-in Lagos store &amp; pharmacy samples included. Test in under 30 seconds.
            </p>
          </div>

          {/* Visual Example Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    SKU REALITY CHECK
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    Indomie Super Pack (40/carton)
                  </p>
                </div>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                  -₦20 / pack loss
                </span>
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <span className="text-slate-600">Previous cost (₦11,200/ctn)</span>
                  <span className="font-mono font-semibold text-slate-900">₦280 / pack</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <span className="text-slate-600">Current shelf price</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    ₦350 (+₦70 paper profit)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
                  <span className="font-medium text-rose-900">
                    New invoice (₦14,800/ctn)
                  </span>
                  <span className="font-mono font-bold text-rose-700">₦370 / pack</span>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                <span className="font-semibold">CostLens Action:</span> Reprice to{" "}
                <span className="font-mono font-bold">₦440</span> for 15% replacement
                margin and stop ₦800/carton cash erosion.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem Section */}
      <section id="problem" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Why paper profits deceive
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Three silent leaks in inflation-era retail.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                01 · Historical Cost Illusion
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Bookkeeping tracks what you paid last month, not what today&apos;s supplier
                invoice costs to replace the same stock.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                <Calculator className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                02 · Carton-to-Unit Blindness
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Suppliers bill by carton, bag, or crate while shops sell per tin or sachet.
                CostLens normalizes every pack deterministically.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">
                03 · Restock Cash Shortfalls
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                When cash is tight, CostLens allocates your exact naira budget to the
                highest-margin, fastest-moving cartons first.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-800">
              How it works
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              From supplier invoice to restock plan in 30 seconds.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: "01",
                title: "Upload or load sample",
                desc: "Snap an invoice photo, upload a PDF/CSV, or click a built-in retail sample.",
              },
              {
                num: "02",
                title: "Confirm extracted SKUs",
                desc: "Review carton counts, previous costs, and shelf prices in an editable table.",
              },
              {
                num: "03",
                title: "Deterministic math check",
                desc: "Pure TypeScript computes replacement margins and flags cash-losing SKUs.",
              },
              {
                num: "04",
                title: "Reprice & export plan",
                desc: "Apply suggested shelf prices, allocate restock cash, and export CSV or PDF.",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-2xl border border-slate-200 bg-white p-6"
              >
                <span className="font-mono text-xs font-bold text-emerald-800">
                  {step.num}
                </span>
                <h3 className="mt-2.5 text-base font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>CostLens · Built for Zura Hack: Beta Edition (Track 02: Fintech &amp; Payments)</p>
          <p>100% deterministic financial calculations · Offline-safe draft persistence</p>
        </div>
      </footer>
    </div>
  );
}
