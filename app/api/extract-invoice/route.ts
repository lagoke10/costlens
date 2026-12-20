import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import {
  extractInvoiceWithAI,
  parseInvoiceTextDeterministic,
} from "@/lib/ai/extractInvoice";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = (await req.json()) as { rawText?: string };
      const rawText = String(body?.rawText || "").trim();
      if (rawText.length < 10) {
        return NextResponse.json(
          { message: "Please paste supplier invoice text to extract." },
          { status: 400 }
        );
      }

      const deterministic = parseInvoiceTextDeterministic(rawText);
      if (deterministic.length > 0) {
        return NextResponse.json({
          ok: true,
          provider: "Deterministic Invoice Parser",
          items: deterministic,
        });
      }

      try {
        const aiResult = await extractInvoiceWithAI({ rawText });
        return NextResponse.json({ ok: true, ...aiResult });
      } catch {
        return NextResponse.json(
          {
            message:
              "Could not parse unstructured invoice text without GROQ_API_KEY or OPENROUTER_API_KEY. Use pipe/CSV format or edit rows manually.",
          },
          { status: 422 }
        );
      }
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { message: "No invoice file uploaded." },
        { status: 400 }
      );
    }

    if (file.size > 4 * 1024 * 1024) {
      return NextResponse.json(
        { message: "Invoice file must be under 4 MB." },
        { status: 400 }
      );
    }

    const lower = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || lower.endsWith(".pdf");
    const isImage =
      file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(lower);

    if (isPdf) {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const { text } = await extractText(buffer, { mergePages: true });
      const cleaned = (text || "").trim();
      if (!cleaned) {
        return NextResponse.json(
          { message: "No selectable text found in PDF." },
          { status: 422 }
        );
      }

      const deterministic = parseInvoiceTextDeterministic(cleaned);
      if (deterministic.length > 0) {
        return NextResponse.json({
          ok: true,
          provider: "PDF + Deterministic Parser",
          items: deterministic,
        });
      }

      const aiResult = await extractInvoiceWithAI({ rawText: cleaned });
      return NextResponse.json({ ok: true, ...aiResult });
    }

    if (isImage) {
      if (!process.env.GROQ_API_KEY && !process.env.OPENROUTER_API_KEY) {
        return NextResponse.json(
          {
            message:
              "Invoice image OCR requires GROQ_API_KEY or OPENROUTER_API_KEY. Paste invoice text or load a 1-click sample instead.",
          },
          { status: 503 }
        );
      }

      const mime = file.type || (lower.endsWith(".png") ? "image/png" : "image/jpeg");
      const bytes = Buffer.from(await file.arrayBuffer());
      const dataUrl = `data:${mime};base64,${bytes.toString("base64")}`;
      const aiResult = await extractInvoiceWithAI({ imageDataUrl: dataUrl });
      return NextResponse.json({ ok: true, ...aiResult });
    }

    const plainText = await file.text();
    const deterministic = parseInvoiceTextDeterministic(plainText);
    if (deterministic.length === 0) {
      return NextResponse.json(
        { message: "Could not detect line items in uploaded text/CSV file." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      provider: "File Parser",
      items: deterministic,
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Failed to extract invoice.",
      },
      { status: 500 }
    );
  }
}
