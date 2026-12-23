import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { localePath, marketForHost, type Locale } from "@/i18n/markets";
import { ContractReview } from "../../components/contract-review";

// Each market checks its own law (legal/es, legal/uk); a market without a law set has no review page.
async function hasReview() {
    return marketForHost((await headers()).get("host")).contractReview;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "review" });
    const site = marketForHost((await headers()).get("host"));
    const market = site.id;
    const url = (lang: Locale) => `https://www.${site.domain}${localePath(site, lang, "/contract-review")}`;
    const key = (k: "metaTitle" | "metaDescription") => (t.has(`${market}.${k}`) ? t(`${market}.${k}`) : t(k));
    return {
        title: key("metaTitle"), description: key("metaDescription"),
        // Without this the page inherits the home page's canonical and search engines skip it.
        alternates: {
            canonical: url(locale as Locale),
            languages: site.locales.length > 1 ? Object.fromEntries(site.locales.map((lang) => [lang, url(lang)])) : {},
        },
    };
}

export default async function Page() {
    if (!(await hasReview())) notFound();
    const { review, nav, waitlist } = await getMessages();
    return (
        <NextIntlClientProvider messages={{ review, nav, waitlist }}>
            <ContractReview />
        </NextIntlClientProvider>
    );
}
