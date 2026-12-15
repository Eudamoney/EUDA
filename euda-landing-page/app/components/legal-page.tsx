import { ArrowRight, ArrowUpRight, Mail } from "lucide-react";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { localePath, marketForHost } from "@/i18n/markets";
import { Header } from "./header";

const resources = {
    retention: "https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data",
    vercel: "https://vercel.com/docs/analytics/privacy-policy",
    vercelDpa: "https://vercel.com/legal/dpa",
    anthropicDpa: "https://www.anthropic.com/legal/data-processing-addendum",
    aepd: "https://sedeaepd.gob.es/",
    ico: "https://ico.org.uk/make-a-complaint/data-protection-complaints/",
};

type LegalSection = {
    heading: string;
    body: string[];
    links?: (keyof typeof resources | "contact" | "privacy")[];
};

export async function LegalPage({ page }: { page: "privacy" | "terms" }) {
    const t = await getTranslations("legal");
    const locale = await getLocale();
    const market = marketForHost((await headers()).get("host"));
    const sections = t.raw(`${page}.sections`) as LegalSection[];

    return (
        <div className="eu-page">
            <Header path={`/${page}`} />
            <main id="main" tabIndex={-1} className="eu-wrap eu-legal">
                <header className="eu-legal__intro">
                    <h1 className="eu-h2">{t(`${page}.title`)}</h1>
                    <time dateTime="2026-12-15">{t("updated")}</time>
                    <p className="eu-lead">{t(`${page}.intro`)}</p>
                </header>
                {sections.map(({ heading, body, links }) => (
                    <section key={heading} className="eu-legal__section">
                        <h2 className="eu-legal__heading">{heading}</h2>
                        {body.map((paragraph) => <p key={paragraph} className="eu-body">{paragraph}</p>)}
                        {links?.map((link) => {
                            if (link === "contact") {
                                return <a key={link} href="mailto:hello@euda.dev"><Mail aria-hidden="true" />hello@euda.dev</a>;
                            }
                            if (link === "privacy") {
                                return (
                                    <a key={link} href={localePath(market, locale, "/privacy")}>
                                        {t("privacy.title")} <ArrowRight aria-hidden="true" />
                                    </a>
                                );
                            }
                            return (
                                <a key={link} href={resources[link]}>
                                    {t(`links.${link}`)} <ArrowUpRight aria-hidden="true" />
                                </a>
                            );
                        })}
                    </section>
                ))}
            </main>
        </div>
    );
}
