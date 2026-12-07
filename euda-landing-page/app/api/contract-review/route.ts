import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextRequest, NextResponse } from "next/server";
import { spanishLaw } from "./law";
import { checkLimits } from "./limits";
import { ReportSchema } from "./schema";

/**
 * POST /api/contract-review: a Spanish rental contract (one PDF, or up to 6 photos of its pages) in,
 * a tenant-facing report out (see schema.ts). Runs on Claude Haiku 5.5 with the Spanish law in legal/es as
 * a cached system prompt. The contract is never stored: it's read into memory, sent to the model, and
 * dropped. Needs ANTHROPIC_API_KEY (and BLOB_READ_WRITE_TOKEN for the daily limits).
 */
export const runtime = "nodejs";
// A review takes 30–90 seconds; Vercel (Fluid compute) allows up to 300.
export const maxDuration = 300;

const MODEL = "claude-haiku-5-5";
// Vercel rejects request bodies over 4.5 MB, so keep the files themselves under 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_IMAGES = 6;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

const INSTRUCTIONS = `You review residential rental contracts for tenants in Spain, for EUDA, a service for renters. Your reader is the tenant: someone without legal training who wants to know whether their contract is fair, what is against the law, and what to do about it.

How to work:
- Read the whole contract before writing anything. It may be a PDF or photos of pages, in Spanish, Catalan or English.
- Use the Spanish law in <law> below as your legal reference, and cite it precisely (for example "LAU art. 36.1" or the ruling's name). Article 6 of the LAU makes any term that worsens Title II for the tenant void, unless the law itself allows it.
- Call a clause "illegal" only when the provided law clearly makes it void. When it depends on facts you don't have, or on rules outside <law>, say so: use "negotiate" or "high_risk", and list the open point in beyondThisCheck.
- <law> holds the LAU as consolidated on 25 May 2023 (including the 2023 housing law reforms), the IRAV rent index in force from January 2025, the CPI cap, five areas of Supreme Court rulings, and Madrid's deposit rules. It does not hold rent caps for "zonas tensionadas", other regions' deposit rules, tax, or anything after those dates: mention such points in beyondThisCheck instead of guessing.
- Check at least: the lease type (vivienda habitual or temporada, and whether a "temporada" label looks like a way around the LAU), duration and the tenant's right to extend, rent and how it can rise, deposit and extra guarantees (the legal limits on months), who pays agency and contract fees, bills and community costs, repairs, early exit and its penalty, the landlord's right to enter, and anything missing that the contract should state.
- Write plainly and briefly. When you use a Spanish legal term, explain it in a few words.
- Never put personal data in any field: no names, DNI/NIE/NIF or passport numbers, street addresses, phone numbers, emails or bank account numbers. When you quote a clause, replace such data with "[…]". The city or region is fine.
- If the document is not a residential rental contract, or can't be read, set isRentalContract to false, explain in notContractReason, and leave the lists empty and the key terms null.
- Don't add disclaimers to the fields: the page shows its own.

<law>
`;

export async function POST(request: NextRequest) {
    if (!process.env.ANTHROPIC_API_KEY) {
        return NextResponse.json({ error: "not_configured" }, { status: 503 });
    }

    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return NextResponse.json({ error: "bad_request" }, { status: 400 });
    }

    const language = form.get("language") === "es" ? "Spanish" : "English";
    const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
    const isPdf = files.length === 1 && files[0].type === "application/pdf";
    const allImages = files.length > 0 && files.every((f) => (IMAGE_TYPES as readonly string[]).includes(f.type));

    if (files.length === 0) return NextResponse.json({ error: "no_file" }, { status: 400 });
    if (!isPdf && !allImages) return NextResponse.json({ error: "file_type" }, { status: 400 });
    if (allImages && files.length > MAX_IMAGES) return NextResponse.json({ error: "too_many_images" }, { status: 400 });
    if (totalBytes > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
    const limits = await checkLimits(ip);
    if (!limits.ok) return NextResponse.json({ error: limits.reason === "visitor" ? "limit_visitor" : "limit_site" }, { status: 429 });

    const attachments: Anthropic.ContentBlockParam[] = await Promise.all(
        files.map(async (file): Promise<Anthropic.ContentBlockParam> => {
            const data = Buffer.from(await file.arrayBuffer()).toString("base64");
            return isPdf
                ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
                : { type: "image", source: { type: "base64", media_type: file.type as ImageType, data } };
        }),
    );

    const client = new Anthropic();
    try {
        const response = await client.messages.parse({
            model: MODEL,
            max_tokens: 16000,
            output_config: { effort: "low", format: zodOutputFormat(ReportSchema) },
            // The instructions and the law never change between requests: cache them, so each review after
            // the first reads them at a tenth of the price.
            system: [{ type: "text", text: `${INSTRUCTIONS}${spanishLaw()}\n</law>`, cache_control: { type: "ephemeral" } }],
            messages: [
                {
                    role: "user",
                    content: [
                        ...attachments,
                        {
                            type: "text",
                            text: `Review this rental contract for the tenant. Write every text field in ${language}; keep quotes from the contract in its original language.`,
                        },
                    ],
                },
            ],
        });

        if (response.stop_reason === "refusal") return NextResponse.json({ error: "declined" }, { status: 422 });
        if (response.stop_reason === "max_tokens" || !response.parsed_output) {
            console.error("Contract review: no complete report", response.stop_reason, response.usage);
            return NextResponse.json({ error: "incomplete" }, { status: 502 });
        }

        await limits.commit();
        // Token use only: never log the contract or the report, they hold personal data.
        console.log("Contract review usage", response.usage);
        return NextResponse.json({ report: response.parsed_output });
    } catch (error) {
        if (error instanceof Anthropic.RateLimitError) {
            return NextResponse.json({ error: "busy" }, { status: 503 });
        } else if (error instanceof Anthropic.BadRequestError) {
            console.error("Contract review: request rejected", error.status, error.message);
            return NextResponse.json({ error: "unreadable" }, { status: 422 });
        } else if (error instanceof Anthropic.APIError) {
            console.error("Contract review: API error", error.status, error.message);
            return NextResponse.json({ error: "failed" }, { status: 502 });
        }
        console.error("Contract review: unexpected error", error);
        return NextResponse.json({ error: "failed" }, { status: 500 });
    }
}
