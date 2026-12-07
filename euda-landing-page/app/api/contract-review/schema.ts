import { z } from "zod";

/**
 * The report the model must return for one contract (structured output: the answer always matches this).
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
            "primary_residence = vivienda habitual (LAU Title II); temporary = temporada/uso distinto por temporada; room = room only; non_residential = local or office; unknown.",
        ),
    leaseTypeExplanation: z.string().describe("One or two sentences: why this type, and why it matters for the tenant."),
    verdict: z.enum(["looks_fair", "some_concerns", "serious_concerns"]),
    headline: z.string().describe("One short sentence summarising the contract for the tenant."),
    summary: z.string().describe("Three to five sentences in plain language: the overall picture and what matters most."),
    keyTerms: z.object({
        monthlyRent: z.number().nullable().describe("Monthly rent in euros, or null if not stated."),
        deposit: z.number().nullable().describe("Fianza in euros, or null."),
        depositMonths: z.number().nullable().describe("Fianza as months of rent, or null."),
        extraGuarantees: z
            .string()
            .nullable()
            .describe("Any extra guarantee (garantía adicional, aval, seguro de impago) and its amount, or null."),
        startDate: z.string().nullable().describe("Start date as written, or null."),
        duration: z.string().nullable().describe("Agreed duration and extensions, in plain words, or null."),
        rentUpdate: z.string().nullable().describe("How and when rent can rise (IPC, IRAV, fixed %), or null."),
        tenantPays: z.array(z.string()).describe("Bills, fees and costs the contract puts on the tenant."),
        agencyFeesOnTenant: z
            .boolean()
            .nullable()
            .describe("True if the tenant is charged agency or contract formalisation fees, null if not mentioned."),
        noticeToLeave: z.string().nullable().describe("What the tenant must do to leave early, or null."),
        region: z.string().nullable().describe("Autonomous community of the property, if it can be told, or null."),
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
                    .describe("The article or ruling from the provided law that supports this, e.g. 'LAU art. 36.1'. Null if none."),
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
            "Points that need law not provided here (e.g. rent caps in a zona tensionada, a region other than Madrid's deposit rules, tax). Empty if none.",
        ),
});

export type Report = z.infer<typeof ReportSchema>;
