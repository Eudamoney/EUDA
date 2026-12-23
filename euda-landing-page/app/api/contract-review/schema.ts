import { z } from "zod";

/**
 * The report the model must return for one contract (structured output: the answer always matches this).
 * Shared by both markets (Spain and England); the system prompt says which law and currency apply.
 * Adapted from the spain-lease-parser prototype's report, cut down to what a tenant acts on. Personal data
 * (names, ID numbers, addresses, bank details) is deliberately not part of it.
 */
export const ReportSchema = z.object({
    isRentalContract: z
        .boolean()
        .describe("False when the document is not a residential rental contract (or is unreadable)."),
    notContractReason: z
        .string()
        .nullable()
        .describe("When isRentalContract is false: one sentence saying what the document seems to be instead."),
    leaseType: z
        .enum(["primary_residence", "temporary", "room", "non_residential", "unknown"])
        .describe(
            "primary_residence = a tenancy of the tenant's main home (Spain: vivienda habitual, LAU Title II; England: assured periodic tenancy); temporary = seasonal, holiday or other short let that is not the main home (Spain: temporada); room = room only, lodger or licence (Spain: a room rented as the tenant's home, which the LAU also protects since 8 October 2026); non_residential = shop, office or other non-home use; unknown.",
        ),
    leaseTypeExplanation: z.string().describe("One or two sentences: why this type, and why it matters for the tenant."),
    verdict: z.enum(["looks_fair", "some_concerns", "serious_concerns"]),
    headline: z.string().describe("One short sentence summarising the contract for the tenant."),
    summary: z.string().describe("Three to five sentences in plain language: the overall picture and what matters most."),
    keyTerms: z.object({
        monthlyRent: z.number().nullable().describe("Monthly rent in the local currency (euros in Spain, pounds in England), or null if not stated. Convert weekly rent to monthly (× 52 ÷ 12)."),
        deposit: z.number().nullable().describe("The tenancy deposit (Spain: fianza) in the local currency, or null."),
        depositMonths: z.number().nullable().describe("Spain only: the fianza as months of rent. Null in England."),
        depositWeeks: z.number().nullable().describe("England only: the deposit as weeks of rent (rent × 12 ÷ 52 = one week). Null in Spain."),
        extraGuarantees: z
            .string()
            .nullable()
            .describe("Any extra guarantee (Spain: garantía adicional, aval, seguro de impago; England: guarantor, holding deposit, rent paid in advance) and its amount, or null."),
        startDate: z.string().nullable().describe("Start date as written, or null."),
        duration: z.string().nullable().describe("Agreed duration and extensions, in plain words, or null."),
        rentUpdate: z.string().nullable().describe("How and when rent can rise (Spain: IPC, IRAV, fixed %; England: rent review clause, section 13 notice), or null."),
        tenantPays: z.array(z.string()).describe("Bills, fees and costs the contract puts on the tenant."),
        agencyFeesOnTenant: z
            .boolean()
            .nullable()
            .describe("True if the tenant is charged agency, admin, referencing or contract fees, null if not mentioned."),
        noticeToLeave: z.string().nullable().describe("What the tenant must do to leave (notice period, early-exit terms), or null."),
        region: z.string().nullable().describe("Region of the property if it can be told (Spain: autonomous community; UK: England, Wales, Scotland or Northern Ireland), or null."),
    }),
    findings: z
        .array(
            z.object({
                title: z.string(),
                severity: z
                    .enum(["illegal", "high_risk", "negotiate", "missing"])
                    .describe(
                        "illegal = void or unenforceable under the law provided; high_risk = legal but seriously against the tenant; negotiate = worth asking to change; missing = something the contract should state and does not.",
                    ),
                clause: z
                    .string()
                    .nullable()
                    .describe("Short quote or clause number from the contract, with personal data removed, or null for missing items."),
                explanation: z.string().describe("Plain-language explanation for the tenant."),
                lawReference: z
                    .string()
                    .nullable()
                    .describe("The provision or ruling from the provided law that supports this, e.g. 'LAU art. 36.1' or 'Tenant Fees Act 2019, s.1'. Null if none."),
                whatToDo: z.string().describe("One concrete next step for the tenant."),
            }),
        )
        .describe("Most serious first."),
    suggestedChanges: z.array(
        z.object({
            clause: z.string().describe("Which clause, in a few words."),
            suggestedText: z.string().describe("Tenant-friendly replacement wording, in the contract's language."),
            reason: z.string(),
        }),
    ),
    questionsForLandlord: z.array(z.string()).describe("Questions the tenant should ask before signing or now."),
    evidenceChecklist: z.array(z.string()).describe("Records the tenant should keep (photos, receipts, inventory...)."),
    beyondThisCheck: z
        .array(z.string())
        .describe(
            "Points that need law not provided here (e.g. Spain: rent caps in a zona tensionada, other regions' deposit rules; England: licensing, safety certificates, Wales or Scotland). Empty if none.",
        ),
});

export type Report = z.infer<typeof ReportSchema>;
