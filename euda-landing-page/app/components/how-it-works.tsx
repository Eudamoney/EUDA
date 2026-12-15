import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, FileCheck2, Gauge, KeyRound, Landmark, Users, Zap } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { localePath, type Market } from "@/i18n/markets";

export function HowItWorks({ market }: { market: Market }) {
    const t = useTranslations("journey");
    const locale = useLocale();
    const steps = [
        { key: "bank", icon: Landmark },
        { key: "bills", icon: Zap },
        { key: "friends", icon: Users },
    ];

    return (
        <section className="eu-journey" id="how-it-works" tabIndex={-1} aria-labelledby="how-title">
            <div className="eu-wrap">
                <div>
                    <p className="eu-kicker">{t("label")}</p>
                    <h2 id="how-title">{t("title")}</h2>
                    <Accordion type="single" collapsible defaultValue="bank">
                        {steps.map(({ key, icon: Icon }) => (
                            <AccordionItem key={key} value={key}>
                                <AccordionTrigger>
                                    <Icon aria-hidden="true" />
                                    {t(`${key}.title`)}
                                </AccordionTrigger>
                                <AccordionContent>{t(`${key}.body`)}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </div>
                <div className="eu-benefits">
                    <h3>{t("benefits")}</h3>
                    <ul>
                        <li><Gauge aria-hidden="true" />{t("profile")}</li>
                        <li><KeyRound aria-hidden="true" />{t("access")}</li>
                        <li><FileCheck2 aria-hidden="true" />{t("contract")}</li>
                    </ul>
                    {market.contractReview && (
                        <Button asChild variant="outline">
                            <a href={localePath(market, locale, "/contract-review")}>
                                {t("try")} <ArrowUpRight aria-hidden="true" />
                            </a>
                        </Button>
                    )}
                </div>
                <p className="eu-note" id="amounts-note" tabIndex={-1}>* {t("note")}</p>
            </div>
        </section>
    );
}
