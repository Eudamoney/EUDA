import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { localePath, marketForHost, type Locale } from "@/i18n/markets";
import { formatDate, getPost, getPosts, getTranslations as getPostTranslations, postPath, postUrl, renderPost, siteUrl } from "@/lib/blog";
import { postJsonLd } from "@/lib/blog-schema";
import { Header } from "../../../components/header";
import { WaitlistButton } from "../../../components/waitlist-form";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

async function load({ params }: Props) {
    const { locale, slug } = await params;
    const market = marketForHost((await headers()).get("host"));
    const post = await getPost(market, locale, slug);
    if (!post) notFound();
    return { market, post, translations: await getPostTranslations(market, post) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
    const { market, post, translations } = await load(props);
    const url = postUrl(market, post);
    return {
        title: `${post.title} | Euda`,
        description: post.description,
        alternates: {
            canonical: url,
            languages: translations.length > 1
                ? Object.fromEntries(translations.map((other) => [other.locale, postUrl(market, other)])) : {},
        },
        openGraph: {
            type: "article", url, siteName: "Euda", title: post.title, description: post.description,
            publishedTime: post.published, modifiedTime: post.updated,
        },
    };
}

export default async function PostPage(props: Props) {
    const { market, post, translations } = await load(props);
    const t = await getTranslations("blog");
    const blogPath = localePath(market, post.locale, "/blog");
    const more = (await getPosts(market, post.locale)).filter((other) => other.slug !== post.slug).slice(0, 3);
    const tool = post.tool === "tax"
        ? market.taxCalculatorPath + (post.locale === "es" ? "?lang=es" : "")
        : localePath(market, post.locale, "/contract-review");
    const jsonLd = postJsonLd(market, post, siteUrl(market) + blogPath, t(`${market.id}.title`));

    return (
        <div className="eu-page">
            <script type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
            <Header path="/blog" localePaths={Object.fromEntries(translations.map((other) => [other.locale, postPath(market, other)]))} />
            <main id="main" tabIndex={-1} className="eu-wrap eu-blog">
                <header>
                    <a className="eu-eyebrow" href={blogPath}>{t(`${market.id}.title`)}</a>
                    <h1 className="eu-h2">{post.title}</h1>
                    <p className="eu-byline">
                        {t("by")}{" · "}
                        <time dateTime={post.updated}>
                            {t("updated", { date: formatDate(post.updated, post.locale) })}
                        </time>
                        {post.reviewedBy && <>{" · "}{t("reviewedBy", { name: post.reviewedBy })}</>}
                    </p>
                </header>
                <article className="eu-article" dangerouslySetInnerHTML={{ __html: renderPost(post) }} />
                <p className="eu-disclosure">{t("disclosure")}</p>
                <aside className="eu-blog-cta">
                    <h2>{t(`${market.id}.ctaTitle`)}</h2>
                    <p>{t("ctaBody")}</p>
                    <WaitlistButton />
                    <a href={tool}>{t(`tool.${post.tool}`)} <ArrowRight aria-hidden="true" /></a>
                </aside>
                {more.length > 0 && (
                    <nav aria-label={t("more")}>
                        <h2 className="eu-legal__heading">{t("more")}</h2>
                        <ul className="eu-posts">
                            {more.map((other) => <li key={other.slug}><a href={postPath(market, other)}>{other.title}</a></li>)}
                        </ul>
                    </nav>
                )}
            </main>
        </div>
    );
}
