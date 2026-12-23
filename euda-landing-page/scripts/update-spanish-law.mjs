// Rebuilds the LAU and RDL 29/2026 files in legal/es from the BOE's consolidated texts: `npm run update:law-es`.
// Afterwards read the diff, then follow "To refresh" in legal/es/SOURCES.md.
import { writeFileSync } from "node:fs";
import path from "node:path";

const out = path.join(import.meta.dirname, "..", "legal", "es");
const LAU = "BOE-A-1994-26003";
const DECREE = "BOE-A-2026-20823";
const HOUSING_LAW = "BOE-A-2023-12203";
const IN_FORCE = "20261008"; // The decree's entry into force.

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const plain = (xml) => xml.replace(/<[^>]+>/g, "")
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (all, name) => entities[name] ?? all).replace(/\s+/g, " ").trim();
const attribute = (tag, name) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1] ?? "";

async function load(id) {
    const response = await fetch(`https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/${id}/texto`,
        { headers: { Accept: "application/xml" }, signal: AbortSignal.timeout(45_000) });
    if (!response.ok) throw new Error(`BOE ${id}: ${response.status}`);
    const blocks = new Map();
    for (const [, tag, body] of (await response.text()).matchAll(/<bloque ([^>]*)>([\s\S]*?)<\/bloque>/g)) {
        blocks.set(attribute(tag, "id"), [...body.matchAll(/<version ([^>]*)>([\s\S]*?)<\/version>/g)].map(([, version, text]) => ({
            published: attribute(version, "fecha_publicacion"),
            paragraphs: [...text.matchAll(/<p(?: class="([^"]*)")?[^>]*>([\s\S]*?)<\/p>/g)]
                .filter(([, kind]) => !kind?.startsWith("nota")).map(([, , p]) => plain(p)).filter(Boolean),
        })));
    }
    return blocks;
}

const [lau, decree, housing] = await Promise.all([load(LAU), load(DECREE), load(HOUSING_LAW)]);
const pick = (blocks, id) => {
    const versions = blocks.get(id);
    if (!versions?.length) throw new Error(`The BOE text has no block "${id}": check its ids`);
    return versions;
};
const section = ([heading, ...paragraphs], level = "###") => [`${level} ${heading}`, ...paragraphs].join("\n\n");
const current = (blocks, id) => section(pick(blocks, id).at(-1).paragraphs);
const latest = [...lau.values()].flat().map((v) => v.published).sort().at(-1);
const date = (d) => `${d.slice(6, 8)}/${d.slice(4, 6)}/${d.slice(0, 4)}`;
const metadata = `## Metadata\n- **Fuente**: ${LAU}\n- **Norma**: Ley 29/1994, de 24 de noviembre, de Arrendamientos Urbanos\n- **Última consolidación**: ${date(latest)} (incluye el Real Decreto-ley 29/2026, en vigor desde el 08/10/2026)`;
const save = (name, parts) => writeFileSync(path.join(out, name), parts.join("\n\n") + "\n");

const article = (n) => ({ "9 bis": "a9-2", "21 bis": "a2-2" })[n] ?? `a${n}`;
const chapters = [
    ["Capítulo I. Normas generales", [6, 7, 8]],
    ["Capítulo II. De la duración del contrato", [9, "9 bis", 10, 11, 12, 13, 14, 15, 16]],
    ["Capítulo III. De la renta", [17, 18, 19, 20]],
    ["Capítulo IV. De los derechos y obligaciones de las partes", [21, "21 bis", 22, 23, 24, 25]],
    ["Capítulo V. De la suspensión, resolución y extinción del contrato", [26, 27, 28]],
];
save("lau_titulo-i-ambito.md", ["# LAU. Título I. Ámbito de la Ley", metadata, ...[1, 2, 3, 4, 5].map((n) => current(lau, article(n)))]);
save("lau_titulo-ii-arrendamientos-vivienda.md", ["# LAU. Título II. De los arrendamientos de vivienda", metadata,
    ...chapters.flatMap(([title, articles]) => [`## ${title}`, ...articles.map((n) => current(lau, article(n)))])]);
save("lau_titulo-iv-disposiciones-comunes.md", ["# LAU. Título IV. Disposiciones comunes", metadata, ...[36, 37].map((n) => current(lau, article(n)))]);
save("lau_disposiciones.md", ["# LAU. Disposiciones adicionales y transitorias", metadata, ...["da", "da-2", "dt", "dt-2"].map((id) => current(lau, id))]);

// What the decree replaced: only the paragraphs that no longer read the same.
const replaced = [2, 3, 4, 5, 7, 10, 11, 17, 18, 20, 21, 25, 27, 36, 37].flatMap((n) => {
    const versions = pick(lau, article(n));
    const before = versions.filter((v) => v.published < "20260901").at(-1);
    const now = new Set(versions.at(-1).paragraphs);
    const [heading, ...paragraphs] = before.paragraphs;
    const gone = paragraphs.filter((p) => !now.has(p));
    return gone.length ? [section([heading, ...gone])] : [];
});
save("lau_redaccion-anterior-a-8-octubre-2026.md", [
    "# LAU. Redacción ANTERIOR al 8 de octubre de 2026 (ya no vigente para contratos nuevos)",
    `## Metadata\n- **Fuente**: ${LAU}, versión anterior al Real Decreto-ley 29/2026\n- **Uso**: solo para contratos firmados antes del 08/10/2026. Se incluyen únicamente los párrafos que el Real Decreto-ley 29/2026 sustituyó o suprimió; el resto de cada artículo no cambió.\n- **Nota sobre el artículo 18**: el tope del IPC ya no es el límite de las actualizaciones de la renta. Para vivienda habitual el límite es el IRAV, también en contratos anteriores (LAU, disposición adicional undécima; Ley 12/2023, disposición transitoria cuarta).`,
    ...replaced]);

save("decretos-ley_29-2026-medidas-alquiler.md", ["# Real Decreto-ley 29/2026, de 6 de octubre. Medidas extraordinarias sobre alquiler de vivienda",
    `## Metadata\n- **Fuente**: ${DECREE}\n- **Vigencia**: desde el ${date(IN_FORCE)}. Convalidado por el Congreso (BOE-A-2026-23755, 13/11/2026)\n- **Nota**: sus modificaciones de la LAU ya están en los textos de la LAU. Aquí solo figuran las medidas que se aplican también a contratos que ya existían. El Real Decreto-ley 28/2026, que ampliaba las prórrogas del artículo 10 de la LAU, fue derogado (BOE-A-2026-23754) y no se aplica.`,
    ...["dt", "df-5", "df-6"].map((id) => {
        // The BOE appends its editorial notes to this block as ordinary text in some versions.
        const { paragraphs } = pick(decree, id).at(-1);
        return section(paragraphs.filter((p) => !/^(Téngase en cuenta|Véase|Se modifica|Se deja)/.test(p)));
    }),
    // Which rent-update limit contracts older than the housing law follow, as the decree rewrote it.
    `## Ley 12/2023, de 24 de mayo, por el derecho a la vivienda (${HOUSING_LAW})`, current(housing, "dt-4")]);
console.log(`LAU as updated on ${date(latest)}`);
