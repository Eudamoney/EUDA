import type { Metadata } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MARKETS, localePath, marketForHost, type Locale } from '@/i18n/markets';
import { MarketProvider } from "../components/market-context";
import { SiteFooter } from "../components/site-footer";
import "@fontsource-variable/dm-sans/wght.css";
import "../globals.css";

type Props = {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
};

async function currentMarket() {
    return marketForHost((await headers()).get("host"));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const market = await currentMarket();
    const t = await getTranslations({ locale, namespace: "meta" });
    const es = MARKETS.es;
    return {
        metadataBase: new URL(`https://${market.domain}`),
        title: t("title"),
        description: t("description"),
        // Tell search engines the Spanish, English (Spain) and UK sites are versions of each other.
        alternates: {
            canonical: localePath(market, locale),
            languages: {
                "es-ES": `https://${es.domain}${localePath(es, "es")}`,
                en: `https://${es.domain}${localePath(es, "en")}`,
                "en-GB": `https://${MARKETS.uk.domain}/`,
            },
        },
        icons: {
            icon: [
                { url: "/favicon.png?v=5", type: "image/png", sizes: "180x180" },
                { url: "/favicon.svg?v=5", type: "image/svg+xml", sizes: "any" },
            ],
            apple: "/favicon.png?v=5",
        },
    };
}

export default async function LocaleLayout({ children, params }: Props) {
    const { locale } = await params;
    const market = await currentMarket();

    // Each market only offers its own languages (eudamoney.co.uk has no Spanish).
    if (!market.locales.includes(locale as Locale)) {
        notFound();
    }

    const { nav, waitlist } = await getMessages();

    return (
        <html lang={locale} data-theme="light" suppressHydrationWarning>
            <head>
                <Script id="theme-boot" strategy="beforeInteractive">
                    {`try { if (localStorage.getItem("euda-theme") === "dark") document.documentElement.dataset.theme = "dark" } catch {}`}
                </Script>
            </head>
            <body>
                <NextIntlClientProvider messages={{ nav, waitlist }}>
                    <MarketProvider market={market}>
                        {children}
                        <SiteFooter market={market} locale={locale} />
                    </MarketProvider>
                </NextIntlClientProvider>
                <Analytics />
            </body>
        </html>
    );
}
