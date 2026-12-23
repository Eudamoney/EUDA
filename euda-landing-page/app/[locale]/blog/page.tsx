import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { localePath, marketForHost, type Locale } from "@/i18n/markets";
import { formatDate, getPosts, postPath, siteUrl } from "@/lib/blog";
import { Header } from "../../components/header";
import { WaitlistButton } from "../../components/waitlist-form";

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    const market = marketForHost((await headers()).get("host"));
    const t = await getTranslations({ locale, namespace: "blog" });
    const url = (lang: Locale) => siteUrl(market) + localePath(market, lang, "/blog");
    return {
        title: t(`${market.id}.metaTitle`),
        description: t(`${market.id}.intro`),
        alternates: {
            canonical: url(locale),
            languages: market.locales.length > 1 ? Object.fromEntries(market.locales.map((lang) => [lang, url(lang)])) : {},
            types: { "application/rss+xml": `${siteUrl(market)}/rss.xml` },
        },
    };
}

export default async function BlogPage({ params }: Props) {
    const { locale } = await params;
    const market = marketForHost((await headers()).get("host"));
    const t = await getTranslations("blog");
    const posts = await getPosts(market, locale);

    return (
        <div className="eu-page">
            <Header path="/blog" />
            <main id="main" tabIndex={-1} className="eu-wrap eu-blog">
                <header>
                    <h1 className="eu-h2">{t(`${market.id}.title`)}</h1>
                    <p className="eu-lead">{t(`${market.id}.intro`)}</p>
                </header>
                <ul className="eu-posts">
                    {posts.map((post) => (
                        <li key={post.slug}>
                            <h2><a href={postPath(market, post)}>{post.title}</a></h2>
                            <p className="eu-body">{post.description}</p>
                            <time dateTime={post.updated}>
                                {formatDate(post.updated, locale)}
                            </time>
                        </li>
                    ))}
                </ul>
                <aside className="eu-blog-cta">
                    <h2>{t(`${market.id}.ctaTitle`)}</h2>
                    <p>{t("ctaBody")}</p>
                    <WaitlistButton />
                </aside>
            </main>
        </div>
    );
}
