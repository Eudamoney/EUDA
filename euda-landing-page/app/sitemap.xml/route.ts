import { localePath, marketForHost } from "@/i18n/markets";
import { getAllPosts, postUrl, siteUrl } from "@/lib/blog";
import { escapeXml } from "@/lib/xml";

export async function GET(request: Request) {
    const market = marketForHost(request.headers.get("host"));
    const posts = await getAllPosts(market);
    const pages = [
        ...market.locales.flatMap((locale) => ["/", "/blog", ...(market.contractReview ? ["/contract-review"] : [])]
            .map((page) => ({ url: siteUrl(market) + localePath(market, locale, page), updated: "" }))),
        { url: siteUrl(market) + market.taxCalculatorPath, updated: "" },
        ...posts.map((post) => ({ url: postUrl(market, post), updated: post.updated })),
    ];
    const urls = pages.map(({ url, updated }) =>
        `<url><loc>${escapeXml(url)}</loc>${updated && `<lastmod>${updated}</lastmod>`}</url>`);
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } },
    );
}
