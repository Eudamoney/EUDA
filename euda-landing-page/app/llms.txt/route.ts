import { getTranslations } from "next-intl/server";
import { localePath, marketForHost } from "@/i18n/markets";
import { getPosts, postUrl, siteUrl } from "@/lib/blog";

/** A plain-text guide to the site for AI assistants (llmstxt.org). */
export async function GET(request: Request) {
    const market = marketForHost(request.headers.get("host"));
    const site = siteUrl(market);
    const sections = await Promise.all(market.locales.map(async (locale) => {
        const t = await getTranslations({ locale, namespace: "blog" });
        const posts = await getPosts(market, locale);
        return [
            `## ${t(`${market.id}.title`)}`, "",
            ...posts.map((post) => `- [${post.title}](${postUrl(market, post)}): ${post.description}`), "",
            `## ${t("llms.tools")}`, "",
            `- [${t("tool.contract")}](${site}${localePath(market, locale, "/contract-review")})`,
            `- [${t("tool.tax")}](${site}${market.taxCalculatorPath}${locale === "es" ? "?lang=es" : ""})`, "",
        ].join("\n");
    }));
    const t = await getTranslations({ locale: market.defaultLocale, namespace: "blog" });
    return new Response(`# Euda\n\n> ${t(`${market.id}.llms`)}\n\n${t("llms.disclosure")}\n\n${sections.join("\n")}`,
        { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
