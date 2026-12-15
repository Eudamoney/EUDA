# Spanish law used by the contract review

Copied from [Eudamoney/spanish-rental-law](https://github.com/Eudamoney/spanish-rental-law) at commit `737371e`
(texts from the BOE). Every file in this folder except this one is sent to the model as the legal reference
for each contract review (see `app/api/contract-review/law.ts`), so keep the set small: about 100 KB, roughly
26,000 tokens.

| File | What it is |
|---|---|
| `lau_titulo-i-ambito.md` | LAU (Ley 29/1994), Title I: scope, housing vs other leases |
| `lau_titulo-ii-arrendamientos-vivienda.md` | LAU Title II: housing leases (duration, rent, deposit, works, termination). Consolidated to 25/05/2023, so it includes Ley 12/2023 |
| `lau_titulo-iv-disposiciones-comunes.md` | LAU Title IV: deposit (fianza) and extra guarantees |
| `decretos-reales_indice-irav.md` | IRAV rent-update index, in force from 01/01/2025 |
| `decretos-reales_limites-ipc.md` | RDL 6/2022 art. 46: the temporary CPI cap on rent updates |
| `jurisprudencia_*.md` | Supreme Court rulings: unfair clauses, evictions, deposit return, repairs, early termination |
| `comunidades-autonomas_madrid_fianza-ivima.md` | Madrid: where the deposit must be lodged |

Not included (on purpose, for size): the 2019 and 2023 reform texts on their own (already in the consolidated
LAU), Titles III and V of the LAU, the Civil Code articles, consumer law on unfair terms, eviction procedure,
energy certificates, and the other regions' deposit rules. The model is told to say when a question needs
something outside this set (for example, rent caps in "zonas tensionadas" or a region other than Madrid).

To refresh: copy the same files from the repo again and update the commit above.
When changing the LAU edition or the included provisions, update the BOE links and paragraph numbers in
`lib/law-references.ts`, the review instructions in `app/api/contract-review/route.ts`, and the edition
shown in both translations. The report links to both the current text and the edition used for the check.
