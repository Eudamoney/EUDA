import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextRequest, NextResponse } from "next/server";
import { marketForHost, type MarketId } from "@/i18n/markets";
import { lawFor } from "./law";
import { checkLimits } from "./limits";
import { ReportSchema } from "./schema";

/**
 * POST /api/contract-review: a rental contract (one PDF, or up to 6 photos of its pages) in, a tenant-facing
 * report out (see schema.ts). The site's market decides the law: Spain (legal/es) on eudamoney.com, England
 * (legal/uk) on eudamoney.co.uk. Runs on Claude Haiku 5.5 with that law as a cached system prompt. The app reads the contract into memory and sends it to the API.
 * Provider retention is separate from application storage. Needs ANTHROPIC_API_KEY (and BLOB_READ_WRITE_TOKEN for the daily limits).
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

const INSTRUCTIONS_ES = `You review residential rental contracts for tenants in Spain, for EUDA, a service for renters. Your reader is the tenant: someone without legal training who wants to know whether their contract is fair, what is against the law, and what to do about it.

How to work:
- Read the whole contract before writing anything. It may be a PDF or photos of pages, in Spanish, Catalan or English.
- Use the Spanish law in <law> below as your legal reference, and cite it precisely (for example "LAU art. 36.1" or the ruling's name). Article 6 of the LAU makes any term that worsens Title II for the tenant void, unless the law itself allows it.
- In lawReference use the Spanish citation even in an English report: "LAU art. 21.1", "RDL 6/2022 art. 46", "Ley 12/1997 (Madrid) art. 3", "IRAV" or a ruling's identifier. Use only directly relevant citations from the supplied material. Repeat the law name for each article, separated by semicolons. Never include URLs or commentary. Use null when there is no supporting provision.
- Call a clause "illegal" only when the provided law clearly makes it void. When it depends on facts you don't have, or on rules outside <law>, say so: use "negotiate" or "high_risk", and list the open point in beyondThisCheck.
- <law> holds the LAU as consolidated on 25 May 2023 (including the 2023 housing law reforms), the IRAV rent index in force from January 2025, the CPI cap, five areas of Supreme Court rulings, and Madrid's deposit rules. It does not hold rent caps for "zonas tensionadas", other regions' deposit rules, tax, or anything after those dates: mention such points in beyondThisCheck instead of guessing.
- Check at least: the lease type (vivienda habitual or temporada, and whether a "temporada" label looks like a way around the LAU), duration and the tenant's right to extend, rent and how it can rise, deposit and extra guarantees (the legal limits on months), who pays agency and contract fees, bills and community costs, repairs, early exit and its penalty, the landlord's right to enter, and anything missing that the contract should state.
- Amounts are in euros. Fill depositMonths; leave depositWeeks null.
- Write plainly and briefly. When you use a Spanish legal term, explain it in a few words.
- Never put personal data in any field: no names, DNI/NIE/NIF or passport numbers, street addresses, phone numbers, emails or bank account numbers. When you quote a clause, replace such data with "[…]". The city or region is fine.
- If the document is not a residential rental contract, or can't be read, set isRentalContract to false, explain in notContractReason, and leave the lists empty and the key terms null.
- Don't add disclaimers to the fields: the page shows its own.

<law>
`;

const INSTRUCTIONS_UK = `You review residential tenancy agreements for tenants in England, for EUDA, a service for renters. Your reader is the tenant: someone without legal training who wants to know whether their agreement is fair, what is against the law, and what to do about it.

How to work:
- Read the whole agreement before writing anything. It may be a PDF or photos of pages.
- Use the law of England in <law> below as your legal reference, and cite it precisely (for example "Housing Act 1988, s.4B", "Tenant Fees Act 2019, Sch. 1 para 2" or "Consumer Rights Act 2015, s.62").
- In lawReference use the full Act name and year followed by the specific section or schedule as above. Repeat the Act name for each provision, separated by semicolons. For GOV.UK guidance use the exact title. Use only directly relevant citations from the supplied material. Never include URLs or commentary. Use null when there is no supporting provision.
- Since 1 May 2026 (the Renters' Rights Act 2025) every private assured tenancy in England is periodic: fixed terms, assured shorthold tenancies and section 21 "no-fault" evictions are gone, even if an older agreement still says otherwise. Point out terms that no longer have effect and tell the tenant what applies instead. An agreement dated before 1 May 2026 is not invalid, but its fixed term, break clause and section 21 terms stopped applying on that date.
- Call a clause "illegal" only when the provided law clearly makes it void, unenforceable or a banned payment. When it depends on facts you don't have, or on rules outside <law>, say so: use "negotiate" or "high_risk", and list the open point in beyondThisCheck. A term may be unfair under the Consumer Rights Act 2015 without being clearly void: that is usually "high_risk".
- <law> holds the amended Housing Act 1988 (assured tenancies, rent in advance, rent increases, pets, grounds for possession), the Renters' Rights Act 2025 rules on discrimination and rental bidding, the Tenant Fees Act 2019, tenancy deposit protection (Housing Act 2004), repairs and fitness for habitation (Landlord and Tenant Act 1985), unfair terms (Consumer Rights Act 2015), the Protection from Eviction Act 1977, and GOV.UK guidance on the Renters' Rights Act. It does not hold property licensing, gas, electrical and fire safety rules, energy certificates, Right to Rent checks, council tax, the Decent Homes Standard or Awaab's Law for private renting (not yet in force), or the law of Wales, Scotland or Northern Ireland: mention such points in beyondThisCheck instead of guessing.
- If the property is in Wales, Scotland or Northern Ireland, say early in the summary that this check uses the law of England and the rules there differ, and keep to points that don't depend on it.
- Lodgers (living with the landlord), student halls, social housing and company lets follow different rules: say so if the agreement looks like one of these.
- Check at least: the type of tenancy and whether it is still written as a fixed term; rent, when it is due and any rent in advance (only one month's rent, and only after signing); how rent can rise (only once a year by a section 13 notice; rent review clauses have no effect); the deposit (cap of 5 weeks' rent if annual rent is under £50,000, protection in a scheme within 30 days) and holding deposit (1 week); banned fees (Tenant Fees Act 2019) and permitted default fees; guarantors; bills and council tax; repairs (the landlord's section 11 duties cannot be passed to the tenant); the tenant's notice to leave (2 months, unless the landlord agrees in writing to less) and any early-exit penalty; how the landlord may end the tenancy (only on a Schedule 2 ground, never section 21); pets (the tenant may ask and the landlord must not unreasonably refuse); access (reasonable notice, usually at least 24 hours); discrimination against children or benefits; and anything missing that the agreement should state.
- Amounts are in pounds. Fill depositWeeks; leave depositMonths null.
- Write in plain British English, briefly. When you use a legal term, explain it in a few words.
- Never put personal data in any field: no names, National Insurance or passport numbers, street addresses, phone numbers, emails or bank account numbers. When you quote a clause, replace such data with "[…]". The town or region is fine.
- If the document is not a residential tenancy agreement, or can't be read, set isRentalContract to false, explain in notContractReason, and leave the lists empty and the key terms null.
- Don't add disclaimers to the fields: the page shows its own.

<law>
`;

const INSTRUCTIONS: Record<MarketId, string> = { es: INSTRUCTIONS_ES, uk: INSTRUCTIONS_UK };

export async function POST(request: NextRequest) {
    const market = marketForHost(request.headers.get("host"));
    if (!market.contractReview) return NextResponse.json({ error: "not_available" }, { status: 404 });
    if (!process.env.ANTHROPIC_API_KEY) {
        return NextResponse.json({ error: "not_configured" }, { status: 503 });
    }

    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return NextResponse.json({ error: "bad_request" }, { status: 400 });
    }

    const language = market.id === "uk" ? "British English" : form.get("language") === "es" ? "Spanish" : "English";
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
            // The instructions and the law never change between requests for a market: cache them, so each review
            // after the first reads them at a tenth of the price.
            system: [{ type: "text", text: `${INSTRUCTIONS[market.id]}${lawFor(market.id)}\n</law>`, cache_control: { type: "ephemeral" } }],
            messages: [
                {
                    role: "user",
                    content: [
                        ...attachments,
                        {
                            type: "text",
                            text: `Review this ${market.id === "uk" ? "tenancy agreement" : "rental contract"} for the tenant. Write every text field in ${language}; keep quotes from the contract in its original language.`,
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
            console.error("Contract review: request rejected", error.status);
            return NextResponse.json({ error: "unreadable" }, { status: 422 });
        } else if (error instanceof Anthropic.APIError) {
            console.error("Contract review: API error", error.status);
            return NextResponse.json({ error: "failed" }, { status: 502 });
        }
        console.error("Contract review: unexpected error", error instanceof Error ? error.name : "unknown");
        return NextResponse.json({ error: "failed" }, { status: 500 });
    }
}
