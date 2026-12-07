"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AppHeader, Button, Icon, MenuDropdown, MenuItem } from "whitelabel-ds";
import { localePath } from "@/i18n/markets";
import { scrollToWaitlist, scrollToId } from "./landing-utils";
import { useMarket } from "./market-context";
import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";

/** On a tool page, the header gets a Share tool button that shares that tool's page. */
export type ShareTool = { title: string; text: string };

export function Header({ share }: { share?: ShareTool } = {}) {
    const t = useTranslations("nav");
    const locale = useLocale();
    const market = useMarket();
    const [stuck, setStuck] = useState(false);
    // AppHeader's mobile="menu" reads window.matchMedia while it first renders, which fails on the
    // server. Render the inline header on the server, then remount with the phone menu in the browser.
    const [inBrowser, setInBrowser] = useState(false);
    useEffect(() => setInBrowser(true), []);
    const [copied, setCopied] = useState(false);

    // Shares the tool's own page (never a report or the visitor's figures). Where the browser has no share
    // sheet, it copies the text and link instead.
    async function shareTool() {
        if (!share) return;
        const url = `${window.location.origin}${window.location.pathname}`;
        if (navigator.share) {
            try {
                await navigator.share({ title: share.title, text: share.text, url });
            } catch {
                // The visitor closed the share sheet.
            }
            return;
        }
        try {
            await navigator.clipboard.writeText(`${share.text} ${url}`);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2500);
        } catch {
            // Clipboard blocked: nothing more to do.
        }
    }

    // The language switch only shows where the market has more than one language (not on eudamoney.co.uk).
    const otherLocale = market.locales.find((l) => l !== locale);
    // The Spain calculator has Spanish too: open it in the language the visitor is reading.
    const calculatorHref = `${market.taxCalculatorPath}${locale === "es" ? "?lang=es" : ""}`;

    useEffect(() => {
        const onScroll = () => setStuck(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    return (
        <AppHeader
            className="eu-header"
            stuck={stuck}
            logo={<Wordmark />}
            brandHref={localePath(market, locale)}
            brandLabel="EUDA"
            key={inBrowser ? "menu" : "inline"}
            mobile={inBrowser ? "menu" : "inline"}
            end={
                <nav className="eu-nav" aria-label={t("about")}>
                    <span className="eu-nav__tools-menu">
                        <MenuDropdown
                            trigger={
                                <Button variant="ghost" size="sm" iconEnd={<Icon name="chevron-down" size={14} />}>
                                    {t("tools")}
                                </Button>
                            }
                        >
                            <MenuItem
                                label={t("taxCalculator")}
                                icon={<Icon name="landmark" size={16} />}
                                trailing={market.flag}
                                onClick={() => (window.location.href = calculatorHref)}
                            />
                            {market.contractReview && (
                                <MenuItem
                                    label={t("contractReview")}
                                    icon={<Icon name="file-check" size={16} />}
                                    trailing={market.flag}
                                    onClick={() => (window.location.href = localePath(market, locale, "/contract-review"))}
                                />
                            )}
                        </MenuDropdown>
                    </span>
                    {/* On a phone the nav sits in the header's "More options" sheet, where the dropdown opens off
                        screen: there the tools show as plain links instead (globals.css swaps the two). */}
                    <div className="eu-nav__tools-flat" role="group" aria-label={t("tools")}>
                        <span className="eu-nav__group">{t("tools")}</span>
                        <a className="eu-nav__link" href={calculatorHref}>
                            <Icon name="landmark" size={16} />
                            {t("taxCalculator")} {market.flag}
                        </a>
                        {market.contractReview && (
                            <a className="eu-nav__link" href={localePath(market, locale, "/contract-review")}>
                                <Icon name="file-check" size={16} />
                                {t("contractReview")} {market.flag}
                            </a>
                        )}
                    </div>
                    <a className="eu-nav__link" href={market.communityUrl} target="_blank" rel="noopener noreferrer">
                        {t("community")}
                    </a>
                    <a
                        className="eu-nav__link"
                        href="#about"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToId("about");
                        }}
                    >
                        {t("about")}
                    </a>
                    {otherLocale && (
                        <a className="eu-nav__link" href={localePath(market, otherLocale)} hrefLang={otherLocale}>
                            <Icon name="globe" size={16} />
                            {otherLocale.toUpperCase()}
                        </a>
                    )}
                    {share && (
                        <Button variant="ghost" size="sm" iconStart={<Icon name="share-2" size={14} />} onClick={shareTool}>
                            {copied ? t("linkCopied") : t("shareTool")}
                        </Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={scrollToWaitlist}>
                        {t("joinWaitlist")}
                    </Button>
                    <ThemeToggle />
                </nav>
            }
        />
    );
}
