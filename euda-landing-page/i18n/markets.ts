/**
 * Markets are separate from languages. The domain decides the market:
 *   eudamoney.com    → Spain: Spanish at /, English at /en, €, Spain tax calculator
 *   eudamoney.co.uk  → UK: English only, £, UK tax calculator
 * Every other host (localhost, Vercel preview URLs) is Spain. To preview the UK site locally,
 * open http://uk.localhost:3001 (browsers send *.localhost to this machine). On Vercel, the branch preview
 * of a branch with "uk" as a word in its name (e.g. feature/contract-review-uk →
 * euda-git-feature-contract-review-uk-….vercel.app) is the UK site.
 */
export type Locale = "en" | "es";
export type MarketId = "es" | "uk";

export interface Market {
    id: MarketId;
    domain: string;
    /** Served without a prefix (/); the other languages get /en etc. */
    defaultLocale: Locale;
    locales: Locale[];
    currency: "EUR" | "GBP";
    /** Shown after market-specific items in the Tools menu. */
    flag: string;
    /** The market's community: a WhatsApp group (header "Community" and the home page's "Join community"). */
    communityUrl: string;
    taxCalculatorPath: string;
    /** Key in messages nav.* for the Tools menu item. */
    taxCalculatorLabel: "taxCalculatorSpain" | "taxCalculatorUk";
    /** The rental contract review (/contract-review), checked against legal/<id>. */
    contractReview: boolean;
}

export const MARKETS: Record<MarketId, Market> = {
    es: {
        id: "es",
        domain: "eudamoney.com",
        defaultLocale: "es",
        locales: ["es", "en"],
        currency: "EUR",
        flag: "🇪🇸",
        communityUrl: "https://chat.whatsapp.com/IihD3MQGug3G6mVQvJd1Bj",
        taxCalculatorPath: "/tax-calculator/spain",
        taxCalculatorLabel: "taxCalculatorSpain",
        contractReview: true,
    },
    uk: {
        id: "uk",
        domain: "eudamoney.co.uk",
        defaultLocale: "en",
        locales: ["en"],
        currency: "GBP",
        flag: "🇬🇧",
        communityUrl: "https://chat.whatsapp.com/FIOmEukBB4p5gnSDHrgWeh",
        taxCalculatorPath: "/tax-calculator/uk",
        taxCalculatorLabel: "taxCalculatorUk",
        contractReview: true,
    },
};

export function marketForHost(host: string | null | undefined): Market {
    const name = (host ?? "").split(":")[0].toLowerCase();
    const ukPreview = name.startsWith("euda-git-") && name.endsWith(".vercel.app") && /-uk-/.test(name);
    const uk = name === "eudamoney.co.uk" || name.endsWith(".eudamoney.co.uk") || name === "uk.localhost" || ukPreview;
    return uk ? MARKETS.uk : MARKETS.es;
}

/** A path on the current market's site in a given language, e.g. ("/privacy", "en") → "/en/privacy" on eudamoney.com. */
export function localePath(market: Market, locale: string, path = "/"): string {
    const rest = path === "/" ? "" : path;
    if (locale === market.defaultLocale) return rest || "/";
    return `/${locale}${rest}`;
}
