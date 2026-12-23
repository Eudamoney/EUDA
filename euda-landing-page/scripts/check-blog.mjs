// Checks every blog article: `npm run check:blog`. Add `-- --links` to also open the outside links.
// It checks form, not truth: legal claims still have to be compared with their source by whoever writes them.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..", "content", "blog");
const OFFICIAL = /\/\/(www\.)?(boe\.es|bocm\.es|ine\.es|comunidad\.madrid|mivau\.gob\.es|legislation\.gov\.uk|gov\.uk|ons\.gov\.uk|london\.gov\.uk)\//;
// Phrases that read as machine-written or as filler.
const FILLER = {
    en: ["delve", "navigate the", "in today's", "it's important to note", "it's worth noting", "whether you're", "game-changer", "unlock", "seamless", "robust", "landscape", "in conclusion", "look no further", "empower", "not just", "ever-changing"],
    es: ["en el mundo actual", "es importante destacar", "cabe destacar", "cabe señalar", "en conclusión", "sin lugar a dudas", "no solo", "a la hora de", "panorama", "empoderar", "hoy en día"],
};
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith(".md"));
const slugs = new Set(files.map((f) => path.basename(f, ".md")));
const links = new Set();
let failed = false;

for (const file of files) {
    const problems = [];
    const [, language] = file.split(path.sep);
    const source = readFileSync(path.join(root, file), "utf8");
    const [, head = "", body = ""] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source) ?? [];
    const meta = Object.fromEntries(head.split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
    const need = (ok, message) => { if (!ok) problems.push(message); };

    for (const key of ["title", "description", "published", "tool"]) need(meta[key], `missing ${key}`);
    for (const key of ["published", "updated"]) need(!meta[key] || /^\d{4}-\d\d-\d\d$/.test(meta[key]), `${key} must be YYYY-MM-DD`);
    need((meta.title ?? "").length <= 70, "title is over 70 characters");
    need((meta.description ?? "").length <= 160, "description is over 160 characters");
    need(["contract", "tax"].includes(meta.tool), "tool must be contract or tax");

    const intro = body.trim().split("\n\n")[0].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    const words = intro.split(/\s+/).length;
    need(!intro.startsWith("#") && words >= 35 && words <= 75, `the opening answer is ${words} words (35-75)`);
    need(!/^# /m.test(body), "no H1 in the body: the title is the H1");
    need(/^\|.+\|\n\|[-| :]+\|/m.test(body), "needs at least one table");
    const faq = /^## (?:FAQ|Preguntas frecuentes)\n([\s\S]*?)(?=^## )/m.exec(body)?.[1] ?? "";
    const questions = (faq.match(/^### .+\?$/gm) ?? []).length;
    need(questions >= 4 && questions <= 6, `the FAQ has ${questions} questions (4-6)`);
    const sources = /^## (?:Sources|Fuentes)\n([\s\S]*)$/m.exec(body)?.[1] ?? "";
    need((sources.match(new RegExp(OFFICIAL, "g")) ?? []).length >= 2, "needs two or more official sources, in the last section");
    need(!/[—–]/.test(source), "contains a long dash");
    for (const phrase of FILLER[language] ?? []) need(!source.toLowerCase().includes(phrase), `filler phrase: "${phrase}"`);

    for (const [, url] of body.matchAll(/\]\(([^)]+)\)/g)) {
        if (url.startsWith("http")) links.add(url);
        else if (url.includes("/blog/")) need(slugs.has(url.split("/blog/")[1].split("#")[0]), `broken link ${url}`);
        else need(/^(\/en)?\/(contract-review|tax-calculator\/(uk|spain)|blog)/.test(url), `unexpected link ${url}`);
    }
    if (meta.translationKey) {
        const twins = files.filter((f) => readFileSync(path.join(root, f), "utf8").includes(`translationKey: ${meta.translationKey}\n`));
        need(twins.length === 2, "translationKey must be on exactly two articles");
    }
    failed ||= problems.length > 0;
    console.log(`${problems.length ? "FAIL" : "ok  "} ${file}${problems.map((p) => `\n       ${p}`).join("")}`);
}

if (process.argv.includes("--links")) {
    await Promise.all([...links].map(async (url) => {
        const status = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "Mozilla/5.0" } })
            .then((r) => r.status, (e) => e.name);
        if (status !== 200) { failed = true; console.log(`FAIL ${status} ${url}`); }
    }));
    console.log(`checked ${links.size} outside links`);
}
if (!existsSync(root) || !files.length) failed = true;
process.exit(failed ? 1 : 0);
