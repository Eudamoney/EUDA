import type { Market } from "@/i18n/markets";
import { getFaq, postUrl, siteUrl, type Post } from "./blog";

/** Structured data for one article. The author is always Euda: a person appears only if they reviewed it. */
export function postJsonLd(market: Market, post: Post, blogUrl: string, blogName: string) {
    const url = postUrl(market, post);
    const site = siteUrl(market);
    const language = post.locale === "es" ? "es-ES" : market.id === "uk" ? "en-GB" : "en";
    const organisation = { "@type": "Organization", "@id": `${site}/#organization`, name: "Euda", url: `${site}/`, logo: `${site}/favicon.png` };
    const faq = getFaq(post);
    return {
        "@context": "https://schema.org",
        "@graph": [
            organisation,
            {
                "@type": "BlogPosting",
                "@id": `${url}#article`,
                headline: post.title,
                description: post.description,
                datePublished: post.published,
                dateModified: post.updated,
                inLanguage: language,
                mainEntityOfPage: url,
                author: { "@id": organisation["@id"] },
                publisher: { "@id": organisation["@id"] },
            },
            {
                "@type": "WebPage",
                "@id": url,
                url,
                name: post.title,
                inLanguage: language,
                speakable: { "@type": "SpeakableSpecification", cssSelector: [".eu-article > p:first-of-type"] },
                ...(post.reviewedBy && { reviewedBy: { "@type": "Person", name: post.reviewedBy } }),
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Euda", item: `${site}/` },
                    { "@type": "ListItem", position: 2, name: blogName, item: blogUrl },
                    { "@type": "ListItem", position: 3, name: post.title, item: url },
                ],
            },
            ...(faq.length ? [{
                "@type": "FAQPage",
                "@id": `${url}#faq`,
                mainEntity: faq.map(({ question, answer }) => ({
                    "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
                })),
            }] : []),
        ],
    };
}
