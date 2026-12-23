import type { MarketId } from "../i18n/markets";

export type LawReference = {
    label: string;
    publisher?: "BOE" | "legislation.gov.uk" | "GOV.UK";
    href?: string;
    reviewedHref?: string;
};

// Only the provisions in legal/es and legal/uk are eligible for links. The model
// provides citation text, never the URL. Keep the two LAU editions distinct.
const BOE = "https://www.boe.es/buscar";
const LAU = `${BOE}/act.php?id=BOE-A-1994-26003`;
const LAU_REVIEWED = `${LAU}&p=20261113&tn=1`;
const LAU_PREVIOUS = `${LAU}&p=20230525&tn=1`;
const DECREE = `${BOE}/act.php?id=BOE-A-2026-20823`;
const IRAV = `${BOE}/doc.php?id=BOE-A-2024-26685`;
const articlePrefix = /^art(?:s|[íi]culos?|icles?)?\.?\s*(?=\d)/i;
const sectionPrefix = /^(?:sections?|ss?)\.?\s*(?=\d)/i;

// Only expand a list when every part can be resolved. Otherwise leave the
// original citation intact, without attributing extra text to the first Act.
function provisions(text: string, list: string, prefix: RegExp, resolve: (number: string) => LawReference | undefined): LawReference[] {
    if (!prefix.test(list)) return [{ label: text }];
    const results: LawReference[] = [];
    for (const part of list.split(/\s*(?:,|\by\b|\band\b)\s*/i)) {
        const number = part.replace(prefix, "");
        const range = /^(\d{1,3})\s*[-–]\s*(\d{1,3})$/.exec(number);
        if (range) {
            const start = Number(range[1]);
            const end = Number(range[2]);
            if (start >= end || end - start > 10) return [{ label: text }];
            for (let n = start; n <= end; n++) {
                const source = resolve(String(n));
                if (!source) return [{ label: text }];
                results.push(source);
            }
        } else {
            const source = resolve(number);
            if (!source) return [{ label: text }];
            results.push(source);
        }
    }
    return results;
}

// Numbered paragraphs in the included Spanish texts. BOE links point to
// the whole article, even when the displayed citation names a paragraph.
const lauParagraphs: Record<string, number> = {
    2: 3, 3: 2, 4: 6, 7: 2, 8: 2, 9: 4, "9 bis": 2, 10: 4, 11: 3, 12: 4, 13: 3, 15: 2,
    16: 4, 17: 9, 18: 2, 19: 4, 20: 5, 21: 5, 22: 3, 23: 2, 24: 2, 25: 8, 27: 4, 36: 7, 37: 2,
};
// The wording before 8 October 2026, which older contracts may still follow.
const previousLauParagraphs: Record<string, number> = {
    2: 2, 3: 2, 4: 6, 8: 2, 9: 3, 10: 4, 12: 4, 13: 3, 15: 2, 16: 4, 17: 7,
    18: 2, 19: 4, 20: 4, 21: 4, 22: 3, 23: 2, 24: 2, 25: 8, 27: 4, 36: 6,
};
// BOE fragments that don't follow the article number.
const lauFragments: Record<string, string> = { "9 bis": "a9-2", "21 bis": "a2-2" };
const dispositions: { pattern: RegExp; label: string; path: string; fragment: string }[] = [
    { pattern: /adicional (?:und[ée]cima|11\.?ª?)/i, label: "LAU disposición adicional undécima", path: "LAU", fragment: "da" },
    { pattern: /adicional (?:duod[ée]cima|12\.?ª?)/i, label: "LAU disposición adicional duodécima", path: "LAU", fragment: "da-2" },
    { pattern: /transitoria (?:s[ée]ptima|7\.?ª?)/i, label: "LAU disposición transitoria séptima", path: "LAU", fragment: "dt" },
    { pattern: /transitoria (?:octava|8\.?ª?)/i, label: "LAU disposición transitoria octava", path: "LAU", fragment: "dt-2" },
    { pattern: /transitoria (?:primera|1\.?ª?)/i, label: "RDL 29/2026 disposición transitoria primera", path: "RDL", fragment: "dt" },
    { pattern: /final (?:quinta|5\.?ª?)/i, label: "RDL 29/2026 disposición final quinta", path: "RDL", fragment: "df-5" },
    { pattern: /final (?:sexta|6\.?ª?)/i, label: "RDL 29/2026 disposición final sexta", path: "RDL", fragment: "df-6" },
];
const madridParagraphs: Record<string, number> = { 3: 2, 4: 3, 5: 3, 6: 3, 7: 2, 8: 3, 9: 3, 12: 4 };

const spanishActs = [
    {
        name: "LAU",
        paragraphs: lauParagraphs,
        pattern: /\b(?:LAU\b(?:\s*\(Ley 29\/1994\))?|Ley (?:29\/1994(?:, de 24 de noviembre)?(?:,? de Arrendamientos Urbanos)?|de Arrendamientos Urbanos)(?:\s*\(LAU\))?)(?!\w)/i,
        article: (n: string) => {
            const number = parseInt(n);
            if (n.includes("bis") ? !lauFragments[n] : !(number >= 1 && number <= 28) && number !== 36 && number !== 37) return;
            const fragment = lauFragments[n] ?? `a${n}`;
            return { href: `${LAU}#${fragment}`, reviewedHref: `${LAU_REVIEWED}#${fragment}` };
        },
    },
    {
        name: "Ley 12/1997 (Madrid)",
        paragraphs: madridParagraphs,
        pattern: /\bLey 12\/1997\b(?: \((?:Comunidad de )?Madrid\)| de la Comunidad de Madrid|, de 4 de junio)?/i,
        article: (n: string) => Number(n) >= 1 && Number(n) <= 12 ? { href: `${BOE}/act.php?id=BOE-A-1998-7942#a${n}` } : undefined,
    },
];

function spanishReferences(text: string): LawReference[] {
    if (/^(?:IRAV|BOE-A-2024-26685|Resolución (?:del INE )?de 18 de diciembre de 2024(?: \(IRAV\))?)$/i.test(text)) {
        return [{ label: text, publisher: "BOE", href: IRAV }];
    }

    const disposition = /disp(?:osici[óo]n|\.)?\s+(.+)/i.exec(text);
    if (disposition) {
        const act = /29\/2026/.test(text) ? "RDL" : /\bLAU\b|29\/1994/.test(text) ? "LAU" : "";
        const source = dispositions.find(({ pattern, path }) => path === act && pattern.test(disposition[1]));
        if (!source) return [{ label: text }];
        return [act === "RDL"
            ? { label: source.label, publisher: "BOE", href: `${DECREE}#${source.fragment}` }
            : { label: source.label, publisher: "BOE", href: `${LAU}#${source.fragment}`, reviewedHref: `${LAU_REVIEWED}#${source.fragment}` }];
    }

    // "LAU art. 11 (redacción anterior)": link to the wording an older contract follows.
    const previous = / \(redacci[óo]n anterior\)$/i.exec(text);
    if (previous) {
        const article = /^LAU arts?\. (\d{1,2})(?:\.(\d))?(?:\.?[a-z]\))?$/i.exec(text.slice(0, previous.index));
        const known = article && spanishActs[0].article(article[1]);
        if (!known || (article[2] && Number(article[2]) > (previousLauParagraphs[article[1]] ?? 0))) return [{ label: text }];
        return [{ label: text, publisher: "BOE", href: `${LAU_PREVIOUS}#a${article[1]}` }];
    }

    for (const act of spanishActs) {
        const match = act.pattern.exec(text);
        if (!match) continue;
        // Both "LAU art. 36.1" and "arts. 6 y 9.1 de la LAU" occur in reports.
        const before = text.slice(0, match.index).trim();
        const after = text.slice(match.index + match[0].length).trim();
        if (before && after) break;
        const articles = before
            ? before.replace(/(?:,| de la| del| of the| of)\s*$/i, "").trim()
            : after.replace(/^[:,–-]\s*/, "");
        return provisions(text, articles, articlePrefix, number => {
            const article = /^([1-9]\d?(?: bis)?)(?:\.([1-9]\d?)|\(([1-9]\d?)\))?(?:\([a-z]\)|\.[a-z]\)?)?$/i.exec(number);
            if (!article) return;
            const n = article[1].toLowerCase();
            const paragraph = article[2] ?? article[3];
            if (paragraph && Number(paragraph) > (act.paragraphs?.[n] ?? 0)) return;
            const source = act.article(n);
            if (!source) return;
            return { label: `${act.name} art. ${number}`, publisher: "BOE", ...source };
        });
    }
    return [{ label: text }];
}

type EnglandAct = {
    name: string;
    path: string;
    // Section -> subsection count, or explicit identifiers for non-consecutive numbering.
    sections: Record<string, number | string>;
    schedules?: Record<string, string>;
};

const englandActs: EnglandAct[] = [
    {
        name: "Housing Act 1988", path: "1988/50",
        sections: {
            1: "1 1A 2 2A 3 4 5 6 7", 3: 5, "4A": 8, "4B": 12, 5: "1 1A",
            7: "1 2 3 4 5 5ZA 5ZB 5A 5B 5C 5D 5E", 8: "1 2 3 4 4AA 4C 4D 4E 4F 5 5A 5B 7",
            13: "1 2 3A 3B 4 4A 4B 4C 4D 4E", "13B": 0, 14: "A1 A2 A3 1 2 3 3A 3B 4 5 8", 15: 4, 16: 0,
            "16A": 6, "16B": 5, "16D": 10, "16E": 5, "16F": 5, "16N": 7, 27: 9, 29: "1 2 3A 3B 3C",
        },
        schedules: { 2: "1 1A 1B 2 2ZA 2ZB 2ZC 2ZD 4 4A 5 5A 5B 5C 5D 5E 5F 5G 5H 6 6A 6B 7 7A 7B 8 9 10 11 12 13 14 14ZA 14A 15 17 18" },
    },
    {
        name: "Housing Act 2004", path: "2004/34",
        sections: { 212: "1 2 3 4 5 6 6A 7 8 9", 213: 10, 214: "1 1ZA 1ZB 1A 2 2A 3 3A 4 5 6", 215: 10 },
    },
    {
        name: "Landlord and Tenant Act 1985", path: "1985/70",
        sections: { 8: "1 2 3 4 5 5A 5B 6", "9A": 9, 10: 3, 11: "1 1A 1B 2 3 3A 4 5 6", 12: 2 },
    },
    {
        name: "Tenant Fees Act 2019", path: "2019/4",
        sections: { 1: 10, 2: 8, 3: 7, 4: 4, 5: 0, 10: "1 2 2A 3 4 5 6 7 8 9 10" },
        schedules: { 1: "1 1A 2 3 4 5 6 7 8 9 10 11", 2: "1 2 3 4 5 6 7 8 9 10 11 12 13" },
    },
    {
        name: "Consumer Rights Act 2015", path: "2015/15",
        sections: { 61: 8, 62: 8, 63: 7, 64: 6, 65: 6, 68: 2, 69: 2 },
        schedules: { 2: "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25" },
    },
    {
        name: "Protection from Eviction Act 1977", path: "1977/43",
        sections: { 1: "1 2 3 3A 3B 3C 4 5 6 7", 3: "1 2 2A 2B 2C 3", 5: "1 1ZA 1ZB 1ZC 1ZD 1A 1B 1C 2 3" },
    },
    { name: "Renters' Rights Act 2025", path: "2025/26", sections: { 33: 3, 34: 3, 35: 4, 41: 0, 42: 2, 56: 6 } },
];

function englandReferences(text: string): LawReference[] {
    const normal = text.replace(/’/g, "'").replace(/ & /g, " and ").replace(/ \(GOV\.UK(?: guidance)?\)$/i, "");
    if (/^(?:GOV\.UK[,:] )?Renters' Rights Act overview for tenants$/i.test(normal)) {
        return [{ label: text, publisher: "GOV.UK", href: "https://www.gov.uk/guidance/renters-rights-act-overview-for-tenants" }];
    }
    if (/^(?:GOV\.UK[,:] )?Guide to the Renters' Rights Act$/i.test(normal)) {
        return [{ label: text, publisher: "GOV.UK", href: "https://www.gov.uk/government/publications/guide-to-the-renters-rights-act/guide-to-the-renters-rights-act" }];
    }
    const act = englandActs.find(({ name }) => normal.toLowerCase().startsWith(name.toLowerCase()));
    if (!act) return [{ label: text }];

    const base = `https://www.legislation.gov.uk/ukpga/${act.path}`;
    const provision = normal.slice(act.name.length).replace(/^[\s,:]+/, "");
    const schedule = /^sch(?:edule)?\.?\s*(\d+)(?:,?\s+(para(?:graph)?\.?|ground)\s*(\d+[a-z]{0,2})(?:\(\w+\))*)?$/i.exec(provision);
    if (schedule && act.schedules?.[schedule[1]]) {
        const [, number, kind, paragraph] = schedule;
        const isGround = kind?.toLowerCase() === "ground";
        const isHousingAct = act.path === "1988/50";
        if (kind && isGround !== isHousingAct) return [{ label: text }];
        let href = `${base}/schedule/${number}`;
        if (paragraph) {
            if (!act.schedules[number].split(" ").includes(paragraph.toUpperCase())) return [{ label: text }];
            // Grounds are headings within the schedule, without stable paragraph IDs.
            if (!isGround) href += `#schedule-${number}-paragraph-${paragraph.toUpperCase()}`;
        }
        return [{ label: text, publisher: "legislation.gov.uk", href }];
    }
    return provisions(text, provision, sectionPrefix, number => {
        const parts = /^(\d+[a-z]*)(?:\(([a-z0-9]{1,3})\)(?:\([a-z0-9]{1,3}\))*)?$/i.exec(number);
        if (!parts) return;
        const section = parts[1].toUpperCase();
        const subsection = parts[2]?.toUpperCase();
        const allowed = act.sections[section];
        if (allowed === undefined) return;
        if (subsection && !(typeof allowed === "number"
            ? /^[1-9]\d*$/.test(subsection) && Number(subsection) <= allowed
            : allowed.split(" ").includes(subsection))) return;
        const label = `${act.name}, s.${number}`;
        const anchor = subsection ? `#section-${section}-${subsection}` : "";
        return { label, publisher: "legislation.gov.uk", href: `${base}/section/${section}${anchor}` };
    });
}

export function lawReferences(market: MarketId, citation: string): LawReference[] {
    const parse = market === "es" ? spanishReferences : englandReferences;
    const entries = citation.split(/[;\n]+|,\s*(?=LAU\s+art|IRAV\b|RDL\b|STS\b|(?:[A-Za-z'’]+ ){1,5}Act \d{4}\b)/i)
        .map(s => s.trim().replace(/\s+/g, " ").replace(/\.$/, "")).filter(Boolean);
    const references = entries.flatMap(parse);
    return [...new Map(references.map(ref => [ref.label, ref])).values()];
}
