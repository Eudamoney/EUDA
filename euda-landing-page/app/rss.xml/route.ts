import { getTranslations } from "next-intl/server";
import { localePath, marketForHost } from "@/i18n/markets";
import { getPosts, postUrl, siteUrl } from "@/lib/blog";
import { escapeXml } from "@/lib/xml";

/** The feed for the market's main language. */
export async function GET(request: Request) {
    const market = marketForHost(request.headers.get("host"));
    const locale = market.defaultLocale;
    const t = await getTranslations({ locale, namespace: "blog" });
    const items = (await getPosts(market, locale)).map((post) => {
        const url = escapeXml(postUrl(market, post));
        return `<item><title>${escapeXml(post.title)}</title><link>${url}</link><guid>${url}</guid>` +
            `<description>${escapeXml(post.description)}</description><pubDate>${new Date(post.published).toUTCString()}</pubDate></item>`;
    });
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${escapeXml(t(`${market.id}.metaTitle`))}</title>` +
        `<link>${siteUrl(market)}${localePath(market, locale, "/blog")}</link><description>${escapeXml(t(`${market.id}.intro`))}</description>` +
        `<language>${locale === "es" ? "es-ES" : "en-GB"}</language>\n${items.join("\n")}\n</channel></rss>\n`,
        { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } },
    );
}
