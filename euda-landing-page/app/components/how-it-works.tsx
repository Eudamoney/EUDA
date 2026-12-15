import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Check, Clock3, PiggyBank, UserRoundCheck } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { localePath, type Market } from "@/i18n/markets";
import { RentPot } from "./rent-example";

export function HowItWorks({ market, goal }: { market: Market; goal: string | null }) {
    const t = useTranslations("journey");
    const locale = useLocale();

    return (
        <section className="eu-journey eu-wrap" id="how-it-works" tabIndex={-1} aria-labelledby="how-title">
            <div className="eu-steps">
                <div>
                    <p className="eu-kicker">{t("label")}</p>
                    <h2 id="how-title">{t("title")}</h2>
                    <Accordion type="single" collapsible defaultValue="sources">
                        {([
                            ["sources", PiggyBank],
                            ["rent", UserRoundCheck],
                            ["payout", Clock3],
                        ] as const).map(([key, Icon]) => (
                            <AccordionItem key={key} value={key}>
                                <AccordionTrigger>
                                    <span aria-hidden="true"><Icon size={18} /></span>
                                    {t(`${key}.title`)}
                                </AccordionTrigger>
                                <AccordionContent>{t(`${key}.body`)}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </div>
                <div className="eu-example">
                    <h3>{t("example.title")}</h3>
                    <div className="eu-example-art">
                        <div>
                            {goal ? (
                                <>
                                    <p>{t("example.goal")}</p>
                                    <strong>{goal}</strong>
                                </>
                            ) : <p>{t("example.uk")}</p>}
                        </div>
                        <RentPot replayLabel={t("example.replay")} />
                    </div>
                    <p className="eu-note" id="amounts-note" tabIndex={-1}>
                        * {goal ? t("example.note") : t("example.ukNote")}
                    </p>
                </div>
            </div>
            <div className="eu-benefits">
                <div className="eu-terrace">
                    {/* The 2:1 source is cropped to fill a much taller frame. Keep the full WebP height. */}
                    <Image src="/terraces.webp" alt="" fill unoptimized />
                </div>
                <div>
                    <h2>{t("benefits")}</h2>
                    <ul>
                        {["profile", "access", "contract"].map(key => (
                            <li key={key}><Check aria-hidden="true" />{t(key)}</li>
                        ))}
                    </ul>
                    {market.contractReview && (
                        <Button asChild variant="outline">
                            <a href={localePath(market, locale, "/contract-review")}>
                                {t("try")} <ArrowUpRight aria-hidden="true" />
                            </a>
                        </Button>
                    )}
                </div>
            </div>
        </section>
    );
}
