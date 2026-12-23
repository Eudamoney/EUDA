import { marketForHost } from "@/i18n/markets";
import { siteUrl } from "@/lib/blog";

// AI search crawlers are welcome: the blog exists to be read and quoted by them.
const AI_CRAWLERS = [
    "OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User", "ClaudeBot",
    "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "Bingbot",
];

export function GET(request: Request) {
    const host = request.headers.get("host");
    // Preview deployments must not compete with the real sites.
    if (host?.endsWith(".vercel.app")) return text("User-agent: *\nDisallow: /\n");
    const rules = "Allow: /\nDisallow: /api/\n";
    return text([
        `User-agent: *\n${rules}`,
        `${AI_CRAWLERS.map((bot) => `User-agent: ${bot}`).join("\n")}\n${rules}`,
        `Sitemap: ${siteUrl(marketForHost(host))}/sitemap.xml\n`,
    ].join("\n"));
}

const text = (body: string) => new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
