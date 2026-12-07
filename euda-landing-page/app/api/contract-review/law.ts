import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The Spanish law the model checks a contract against: every .md file in legal/es except SOURCES.md,
 * in a fixed order (so the cached prompt prefix never changes between requests). next.config.ts includes
 * legal/es in this route's deployment.
 */
let cached: string | null = null;

export function spanishLaw(): string {
    if (cached) return cached;
    const dir = path.join(process.cwd(), "legal", "es");
    const files = readdirSync(dir)
        .filter((f) => f.endsWith(".md") && f !== "SOURCES.md")
        .sort();
    cached = files
        .map((f) => `<document name="${f.replace(/\.md$/, "")}">\n${readFileSync(path.join(dir, f), "utf8").trim()}\n</document>`)
        .join("\n\n");
    return cached;
}
