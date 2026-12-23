---
name: euda-blog
description: Research, write and check an article for the Euda blog, for renters in London (eudamoney.co.uk) or Madrid (eudamoney.com). Use for "/euda-blog", "write a blog post for Euda", or updating an existing article.
---

# Write a Euda blog article

Usage: `/euda-blog uk "question"` or `/euda-blog es "question"`. With no topic, propose the next one from `topics.md` next to this file.

The aim is to give renters an accurate answer that search engines and AI assistants can quote, and to bring renters in London and Madrid to the waitlist.

## 1. Research before writing

- One article answers one question a renter would type. Check `euda-landing-page/content/blog` first: update an existing article rather than writing a near-duplicate.
- Every legal claim, date and figure must come from the official text **as it is in force today**, read in this session: legislation.gov.uk and GOV.UK for England; the BOE (consolidated text), INE and Comunidad de Madrid for Spain. Use ONS or INE for figures.
- `euda-landing-page/legal/` is a starting point only. It can be out of date: check the edition in `legal/es/SOURCES.md` against the BOE. The Spanish LAU there is the text updated on 13 November 2026, with Real Decreto-ley 29/2026 (in force 8 October 2026). Real Decreto-ley 28/2026, which would have lengthened article 10 extensions, was repealed in November 2026: don't cite it.
- Use news, law firm and agency pages to find questions and leads, never as the source for a claim.
- If something can't be confirmed, leave it out or say plainly that it isn't confirmed.

## 2. Write the file

`euda-landing-page/content/blog/<uk|es>/<en|es>/<slug>.md`, with front matter: `title`, `description` (max 160 characters), `published` (today), `tool` (`contract` or `tax`: the free tool that helps this reader), and `updated` when revising. Set `reviewedBy` only if a named person really reviewed it and agreed to be named.

- UK: English. Spain: write in Spanish first, then an English version for foreigners in Madrid. Both get the same `translationKey`.
- Write UK and Spanish articles separately. The law differs, so never adapt one from the other.

Structure:
1. Opening paragraph, no heading: the full answer in 40 to 60 words. It must make sense quoted on its own, including the place.
2. A short paragraph on who the rules cover and since when.
3. `##` sections with specific headings. At least one table. Numbered steps for things to do. A worked example with real dates or amounts.
4. `## FAQ` or `## Preguntas frecuentes`: 4 to 6 `###` questions. Each answer stands alone and names the country or law.
5. `## Sources` or `## Fuentes`: links to the exact official pages.

Style: plain words, "you"/"tú", short sentences, no long dashes, no filler, no scare tactics. Say "get advice" where a mistake could cost someone their home. Don't promise what Euda will do or pay: it hasn't launched.

## 3. Check

1. In `euda-landing-page`, run `npm run check:blog -- --links` and fix every failure.
2. Go through the article claim by claim against the source text. Recalculate each example.
3. Open it locally: `localhost:3001/blog/...` (Spain) or `uk.localhost:3001/blog/...` (UK).

## 4. Hand over

Show the user the article and list anything uncertain. Commit, push or merge only when they say so. Merging publishes it. Use a branch name containing `-uk` for UK articles so the Vercel preview shows the UK site. Then mark the topic as done in `topics.md`.
