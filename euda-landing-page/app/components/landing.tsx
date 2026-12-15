import Image from "next/image";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, Check, House, MessageCircle, PiggyBank, ShieldCheck, UserRoundCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { marketForHost } from "@/i18n/markets";
import { Header } from "./header";
import { Hero } from "./hero";
import { HowItWorks } from "./how-it-works";
import { WaitlistButton } from "./waitlist-form";

async function RentPreview({ rent, goal }: { rent: string; goal: string | null }) {
    const t = await getTranslations("preview");
    const curve = "M2 57C11 57 16 45 24 46S35 50 42 43 52 28 60 31 70 38 78 28 87 18 95 19 105 13 116 6";

    return (
        <figure className="eu-preview">
            <figcaption className="sr-only">{t("caption")}</figcaption>
            <div className="eu-portrait">
                <Image src="/euda-renter-hero.webp" alt="" width={1024} height={1024} preload unoptimized />
                {/* Let the brand colour show through the studio white without tinting the portrait. */}
                <svg width="0" height="0" aria-hidden="true">
                    <filter id="studio-white" colorInterpolationFilters="sRGB">
                        <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -3 -5 0 7.7" />
                    </filter>
                </svg>
            </div>
            <svg className="eu-rays" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
                <path d="M7 56C6 42 12 13 17 6Q22 -1 30 3T34 14L15 58Q9 65 7 56M31 66Q48 37 69 22C79 15 89 29 81 36L37 73Q25 78 31 66M47 86Q71 74 91 73C102 72 102 89 92 89L48 94Q38 93 47 86" />
            </svg>
            <div className="eu-payment">
                <span className="eu-house"><House aria-hidden="true" /></span>
                <div>
                    <p>{t("rent")}</p>
                    <strong>{rent}</strong>
                </div>
                <span className="eu-check"><Check aria-hidden="true" /></span>
            </div>
            <div className="eu-pot">
                <p><PiggyBank aria-hidden="true" />{t("pot")}</p>
                <strong className={goal ? undefined : "eu-pot-sources"}>
                    {goal ?? t("bills")}
                    <a href="#amounts-note" aria-label={t("noteLink")}>*</a>
                </strong>
                <span>{goal ? t("goal") : t("referrals")}</span>
                <svg className="eu-chart" viewBox="0 0 124 72" fill="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="area" x2="0" y2="1">
                            <stop stopColor="currentColor" stopOpacity=".32" />
                            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <path d={curve + "V72H2Z"} fill="url(#area)" />
                    <path d={curve} pathLength="1" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="116" cy="6" r="6" fill="currentColor" />
                </svg>
            </div>
        </figure>
    );
}

export async function Landing() {
    const t = await getTranslations();
    const market = marketForHost((await headers()).get("host"));
    const locale = await getLocale() === "es" ? "es-ES" : "en-GB";
    const money = { style: "currency", currency: market.currency, useGrouping: "always" } as const;
    const rent = new Intl.NumberFormat(locale, money).format(1200);
    // The first-year estimate is specific to Spain, including its English page.
    const goal = market.id === "es"
        ? new Intl.NumberFormat(locale, { ...money, maximumFractionDigits: 0 }).format(100)
        : null;

    return (
        <div className="eu-home">
            <Header />
            <main id="main" tabIndex={-1}>
                <Hero>
                    <div className="eu-wrap">
                        <div className="eu-intro">
                            <p className="eu-availability">{t(`hero.launch.${market.id}`)}</p>
                            <h1 id="headline">
                                {t.rich("hero.headline", {
                                    line: text => <span>{text}</span>,
                                    emphasis: text => (
                                        <span className="eu-emphasis">
                                            {text}
                                            <svg viewBox="0 0 240 30" preserveAspectRatio="none" aria-hidden="true">
                                                <path fill="currentColor" d="M3 19C61 1 173 -7 232 10Q242 14 236 23C164 11 66 18 9 29Q0 30 3 19" />
                                            </svg>
                                        </span>
                                    ),
                                })}
                            </h1>
                            <p className="eu-summary">{t("hero.subheadline")}</p>
                            <div className="eu-row" id="waitlist">
                                <WaitlistButton />
                                <a href="#how-it-works" className="eu-explore">
                                    {t("nav.how")} <ArrowDown aria-hidden="true" />
                                </a>
                            </div>
                        </div>
                        <RentPreview rent={rent} goal={goal} />
                    </div>
                </Hero>

                <div className="eu-assurances">
                    <ul className="eu-wrap">
                        {([["rent", Wallet], ["landlord", UserRoundCheck], ["bank", ShieldCheck]] as const).map(([key, Icon]) => (
                            <li key={key}>
                                <span><Icon aria-hidden="true" /></span>
                                <div>
                                    <strong>{t(`trust.${key}.title`)}</strong>
                                    <p>{t(`trust.${key}.body`)}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>

                <HowItWorks market={market} goal={goal} />

                <section className="eu-about" id="about" tabIndex={-1} aria-labelledby="about-title">
                    <div className="eu-wrap">
                        <p className="eu-kicker">{t("nav.about")}</p>
                        <h2 id="about-title">{t("about.title")}</h2>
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
