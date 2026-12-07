import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { MarketId } from "@/i18n/markets";

/**
 * The law the model checks a contract against, per market: every .md file in legal/<market> except
 * SOURCES.md, in a fixed order (so the cached prompt prefix never changes between requests).
 * legal/es is Spanish law, legal/uk is the law of England. next.config.ts includes both folders in this
 * route's deployment.
 */
const cache = new Map<MarketId, string>();

export function lawFor(market: MarketId): string {
    const hit = cache.get(market);
    if (hit) return hit;
    const dir = path.join(process.cwd(), "legal", market);
    const files = readdirSync(dir)
        .filter((f) => f.endsWith(".md") && f !== "SOURCES.md")
        .sort();
    const law = files
        .map((f) => `<document name="${f.replace(/\.md$/, "")}">\n${readFileSync(path.join(dir, f), "utf8").trim()}\n</document>`)
        .join("\n\n");
    cache.set(market, law);
    return law;
}
