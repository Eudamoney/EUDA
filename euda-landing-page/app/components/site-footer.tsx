import { useTranslations } from "next-intl";
import { localePath, type Market } from "@/i18n/markets";
import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";

export function SiteFooter({ market, locale }: { market: Market; locale: string }) {
    const t = useTranslations("footer");
    return (
        <footer className="eu-footer">
            <div className="eu-wrap">
                <a href={localePath(market, locale)}><Wordmark /></a>
                <small>{t("copyright")}</small>
                <nav aria-label={t("legalLinks")}>
                    <a href={localePath(market, locale, "/blog")}>{t("blog")}</a>
                    <a href={localePath(market, locale, "/terms")}>{t("terms")}</a>
                    <a href={localePath(market, locale, "/privacy")}>{t("privacy")}</a>
                    <a href="mailto:hello@euda.dev">{t("contact")}</a>
                </nav>
                <ThemeToggle />
            </div>
        </footer>
    );
}
