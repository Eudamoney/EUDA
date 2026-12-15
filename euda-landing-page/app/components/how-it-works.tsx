import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Check } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { localePath, type Market } from "@/i18n/markets";
import { RentExample } from "./rent-example";

export function HowItWorks({ market, monthlySaving }: { market: Market; monthlySaving: number }) {
    const t = useTranslations("journey");
    const locale = useLocale();

    return (
        <section className="eu-journey eu-wrap" id="how-it-works" tabIndex={-1} aria-labelledby="how-title">
            <div className="eu-steps">
                <div>
                    <p className="eu-kicker">{t("label")}</p>
                    <h2 id="how-title">{t("title")}</h2>
                    <Accordion type="single" collapsible defaultValue="bank">
                        {["bank", "bills", "friends"].map((key, index) => (
                            <AccordionItem key={key} value={key}>
                                <AccordionTrigger>
                                    <span aria-hidden="true">{index + 1}</span>
                                    {t(`${key}.title`)}
                                </AccordionTrigger>
                                <AccordionContent>{t(`${key}.body`)}</AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </div>
                <div>
                    <RentExample monthly={monthlySaving} labels={{
                        title: t("example.title"), monthly: t("example.monthly"),
                        halfYear: t("example.halfYear"), year: t("example.year"),
                    }} />
                    <p className="eu-note" id="amounts-note" tabIndex={-1}>* {t("note")}</p>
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
