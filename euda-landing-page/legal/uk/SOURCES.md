# Law of England used by the contract review

Every file in this folder except this one is sent to the model as the legal reference for each review on
eudamoney.co.uk (see `app/api/contract-review/law.ts`). About 270 KB, roughly 68,000 tokens; keep it under
about 350 KB so the prompt stays under 100,000 tokens (Haiku's cheaper price tier).

Fetched on 7 December 2026. The Acts are the latest revised text on legislation.gov.uk, which already
includes the Renters' Rights Act 2025 changes in force from 1 May 2026; repealed wording was stripped out.
All texts are Crown copyright under the Open Government Licence v3.0.

| File | What it is |
|---|---|
| `housing-act-1988_assured-tenancies.md` | Housing Act 1988 Part I, selected sections: periodic tenancies (s.4A), rent in advance (s.4B), security of tenure, possession, rent increases (s.13–14), pets (s.16A–16B), landlord duties (s.16D–16F), guarantors (s.16N), unlawful eviction and harassment |
| `housing-act-1988_schedule-2-grounds-for-possession.md` | Schedule 2: the grounds a landlord must prove to end a tenancy |
| `renters-rights-act-2025_discrimination-and-bidding.md` | Renters' Rights Act 2025 ss.33–35, 41–42 (children and benefits discrimination) and s.56 (rental bidding) |
| `tenant-fees-act-2019.md` | Banned and permitted payments, the 5-week deposit cap, holding deposits |
| `housing-act-2004_tenancy-deposits.md` | ss.212–215: deposit protection and prescribed information |
| `landlord-and-tenant-act-1985_repairs.md` | ss.8–12: fitness for human habitation, the landlord's repairing duties |
| `consumer-rights-act-2015_unfair-terms.md` | Part 2: unfair terms and the "grey list" |
| `protection-from-eviction-act-1977.md` | ss.1, 3, 5: unlawful eviction, harassment, notices to quit (the tenant's 2 months) |
| `govuk_renters-rights-act-overview-for-tenants.md` | GOV.UK overview for tenants, updated 1 May 2026 |
| `govuk_guide-to-the-renters-rights-act.md` | GOV.UK guide to the Act (November 2025, before commencement) |

Not included (on purpose, for size or because not in force): property licensing (Housing Act 2004 Parts 2–3),
gas, electrical, smoke and CO alarm regulations, energy performance certificates, Right to Rent, council tax,
the Decent Homes Standard and Awaab's Law for private renting (later phases), the landlord database and
ombudsman, CMA guidance on unfair tenancy terms, and the law of Wales, Scotland and Northern Ireland. The
model is told to say when a question needs something outside this set.

To refresh: re-fetch the same provisions from legislation.gov.uk (`<path>/data.xml`, dropping `<Repeal>`
elements) and the two GOV.UK pages (`https://www.gov.uk/api/content/<path>`), and update the date above.
Keep the section, subsection and schedule identifiers in `lib/law-references.ts` in sync with the included
provisions. The report leaves unrecognised citations as plain text.
