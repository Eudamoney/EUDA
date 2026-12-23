# Spanish law used by the contract review

Every file in this folder except this one is sent to the model as the legal reference for each contract review
(see `app/api/contract-review/law.ts`), so keep the set small: about 120 KB.

| File | What it is | Where it comes from |
|---|---|---|
| `lau_titulo-i-ambito.md`, `lau_titulo-ii-…`, `lau_titulo-iv-…` | LAU (Ley 29/1994), Titles I, II and IV, as updated on 13/11/2026 | Generated from the BOE |
| `lau_disposiciones.md` | The LAU's provisions on regional law, zonas tensionadas and older temporary lets | Generated from the BOE |
| `lau_redaccion-anterior-a-8-octubre-2026.md` | Only the paragraphs that Real Decreto-ley 29/2026 replaced, for contracts signed before it | Generated from the BOE |
| `decretos-ley_29-2026-medidas-alquiler.md` | The two-year extension and the 2% cap until 31/12/2027 | Generated from the BOE |
| `decretos-reales_indice-irav.md` | How the IRAV rent-update index is defined | Copied, see below |
| `jurisprudencia_*.md` | Notes on case law. Summaries, not official texts; their rulings have not been checked one by one against CENDOJ | Copied, then edited for the October 2026 changes |
| `comunidades-autonomas_madrid_fianza-ivima.md` | Madrid: where the deposit must be lodged | Copied |

"Copied" means from [Eudamoney/spanish-rental-law](https://github.com/Eudamoney/spanish-rental-law) at commit
`737371e`. That repository still has the LAU of 25/05/2023: don't copy the LAU from it.

Not included (on purpose, for size): Title III (business leases) and Title V (fines for short-let platforms) of the
LAU, the Civil Code, consumer law, eviction procedure, energy certificates, and the other regions' rules. The CPI
cap of Real Decreto-ley 6/2022 was removed because it ended on 31/12/2024.

To refresh, run `npm run update:law-es` and read the diff. If the LAU changed, also update:
- the edition date, paragraph numbers and BOE links in `lib/law-references.ts`
- the review instructions in `app/api/contract-review/route.ts`
- the edition shown in `messages/*.json`, and the case-law notes that mention the changed articles
