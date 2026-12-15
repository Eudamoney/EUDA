import { ArrowUpRight, Scale } from "lucide-react";
import { useTranslations } from "next-intl";
import { lawReferences } from "@/lib/law-references";
import { useMarket } from "./market-context";

export function ReviewSources({ citation }: { citation: string }) {
    const t = useTranslations("review");
    const market = useMarket();
    const references = lawReferences(market.id, citation);
    if (!references.length) return null;

    return (
        <div className="cr-sources">
            <p className="cr-sources__title"><Scale aria-hidden="true" />{t("law")}</p>
            <ul role="list">
                {references.map(({ label, href, publisher, reviewedHref }) => (
                    <li key={label}>
                        {href ? (
                            <a className="cr-source" href={href} target="_blank" rel="noopener noreferrer">
                                <span>{label}</span>
                                <span className="cr-publisher">{publisher} <ArrowUpRight aria-hidden="true" /></span>
                                <span className="sr-only">{t("opensNewTab")}</span>
                            </a>
                        ) : (
                            <span className="cr-citation">{label}</span>
                        )}
                        {reviewedHref && (
                            <a className="cr-edition" href={reviewedHref} target="_blank" rel="noopener noreferrer">
                                {t("reviewedEdition")}<ArrowUpRight aria-hidden="true" />
                                <span className="sr-only">{label} {t("opensNewTab")}</span>
                            </a>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    );
}
