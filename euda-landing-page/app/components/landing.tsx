import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, ArrowUpRight, Check, House, MessageCircle, PiggyBank, ShieldCheck, UserRoundCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { marketForHost, type Market } from "@/i18n/markets";
import { Header } from "./header";
import { Hero } from "./hero";
import { HowItWorks } from "./how-it-works";
import { WaitlistButton } from "./waitlist-form";

async function RentPreview({ market }: { market: Market }) {
    const t = await getTranslations("preview");
    const locale = await getLocale();
    const currency = new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-GB", {
        style: "currency", currency: market.currency, useGrouping: "always",
    });

    const curve = "M1 56C9 55 15 43 23 45S33 51 41 42 51 28 58 31 68 39 76 29 85 17 94 19 107 14 116 7";

    return (
        <figure className="eu-preview">
            <figcaption className="sr-only">{t("caption")}</figcaption>
            <Card className="eu-glass eu-payment">
                <span className="eu-house"><House aria-hidden="true" /></span>
                <div>
                    <p>{t("rent")}</p>
                    <strong>{currency.format(1200)}</strong>
                </div>
                <span className="eu-check"><Check aria-hidden="true" /></span>
            </Card>
            <Card className="eu-glass eu-pot">
                <p><PiggyBank aria-hidden="true" />{t("pot")}</p>
                <strong>
                    {currency.format(100)}
                    <a href="#amounts-note" aria-label={t("noteLink")}>*</a>
                </strong>
                <span><ArrowUpRight aria-hidden="true" />{t("growth", { amount: currency.format(18) })}</span>
                <svg className="eu-chart" viewBox="0 0 124 72" fill="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="area" x2="0" y2="1">
                            <stop stopColor="currentColor" stopOpacity=".32" />
                            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <path d={curve + "V72H1Z"} fill="url(#area)" />
                    <path d={curve} pathLength="1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="116" cy="7" r="7" fill="currentColor" opacity=".17" />
                    <circle cx="116" cy="7" r="4" fill="currentColor" />
                </svg>
            </Card>
        </figure>
    );
}

export async function Landing() {
    const t = await getTranslations();
    const market = marketForHost((await headers()).get("host"));

    return (
        <div className="eu-home">
            <Header />
            <main id="main" tabIndex={-1}>
                <Hero>
                    <div className="eu-wrap">
                        <div className="eu-intro">
                            <p className="eu-availability">{t(`hero.launch.${market.id}`)}</p>
                            <h1 id="headline">{t("hero.headline")} <span>{t("hero.headline2")}</span></h1>
                            <p className="eu-summary">{t("hero.subheadline")}</p>
                            <div className="eu-row" id="waitlist">
                                <WaitlistButton />
                                <a href="#how-it-works" className="eu-explore">
                                    {t("nav.how")} <ArrowDown aria-hidden="true" />
                                </a>
                            </div>
                        </div>
                        <RentPreview market={market} />
                    </div>
                </Hero>

                <ul className="eu-wrap eu-assurances">
                    {([["rent", Wallet], ["landlord", UserRoundCheck], ["bank", ShieldCheck]] as const).map(([key, Icon]) => (
                        <li key={key}>
                            <Icon aria-hidden="true" />
                            <div>
                                <strong>{t(`trust.${key}.title`)}</strong>
                                <p>{t(`trust.${key}.body`)}</p>
                            </div>
                        </li>
                    ))}
                </ul>

                <HowItWorks market={market} />

                <section className="eu-about eu-wrap" id="about" tabIndex={-1} aria-labelledby="about-title">
                    <div>
                        <p className="eu-kicker">{t("nav.about")}</p>
                        <h2 id="about-title">{t("about.title")}</h2>
                    </div>
                    <div>
                        <p>{t("about.body")}</p>
                        <p>{t("about.launch")}</p>
                        <div className="eu-row">
                            <WaitlistButton />
                            <Button variant="link" asChild>
                                <a href={market.communityUrl} target="_blank" rel="noopener noreferrer">
                                    <MessageCircle aria-hidden="true" />{t("nav.community")}
                                </a>
                            </Button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
