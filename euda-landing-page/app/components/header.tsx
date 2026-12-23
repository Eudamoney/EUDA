"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Check, ChevronDown, FileCheck2, Globe, Landmark, Menu, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { localePath, type Locale } from "@/i18n/markets";
import { useMarket } from "./market-context";
import { WaitlistButton } from "./waitlist-form";
import { Wordmark } from "./wordmark";

type ShareTool = { title: string; text: string };

// A keypress during hydration can open a menu before Radix has registered
// its keyboard listener. Only intervene if focus stays on the menu itself.
function focusMenuEntry(event: React.FocusEvent<HTMLDivElement>) {
    const menu = event.currentTarget;
    if (event.target !== menu || !menu.matches(":focus-visible")) return;
    queueMicrotask(() => {
        if (document.activeElement === menu) {
            menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
        }
    });
}

function ShareButton({ share }: { share: ShareTool }) {
    const t = useTranslations("nav");
    const [status, setStatus] = useState<"linkCopied" | "shareFailed" | null>(null);
    useEffect(() => {
        if (!status) return;
        const timer = window.setTimeout(() => setStatus(null), 3000);
        return () => window.clearTimeout(timer);
    }, [status]);

    async function shareTool() {
        const url = window.location.origin + window.location.pathname +
            (new URLSearchParams(location.search).get("lang") === "es" ? "?lang=es" : "");
        try {
            if (navigator.share) {
                await navigator.share({ ...share, url });
            } else {
                await navigator.clipboard.writeText(share.text + "\n" + url);
                setStatus("linkCopied");
            }
        } catch (error) {
            if (!(error instanceof DOMException && error.name === "AbortError")) setStatus("shareFailed");
        }
    }

    return (
        <div className="relative">
            <Button variant="ghost" className="eu-share size-11 rounded-full" onClick={shareTool} aria-label={t("shareTool")}>
                {status === "linkCopied" ? <Check /> : <Share2 />}
            </Button>
            <span className="eu-share-status" role="status">{status && t(status)}</span>
        </div>
    );
}

export function Header({ path = "/", localePaths, share, onLocaleChange }: {
    path?: string;
    /** Full paths for languages where the page's address differs, such as a translated blog article. */
    localePaths?: Partial<Record<Locale, string>>;
    share?: ShareTool;
    onLocaleChange?: (locale: Locale) => void;
}) {
    const t = useTranslations("nav");
    const locale = useLocale();
    const market = useMarket();
    const home = localePath(market, locale);
    const section = useRef<HTMLElement | null>(null);

    // Keep the mobile drawer from returning focus to its trigger after in-page navigation.
    function rememberSection(event: React.MouseEvent<HTMLAnchorElement>) {
        section.current = document.getElementById(event.currentTarget.hash.slice(1));
    }

    function restoreFocus(event: Event) {
        if (!section.current) return;
        event.preventDefault();
        section.current.focus({ preventScroll: true });
        section.current = null;
    }

    // The standalone calculator uses a query string and keeps the entered figures in memory.
    const calculatorPath = (lang: string) => market.taxCalculatorPath + (lang === "es" ? "?lang=es" : "");
    function languageOption(lang: Locale) {
        const current = lang === locale;
        const label = (
            <>
                {lang === "es" ? "Español" : "English"}
                {current && <Check className="ml-auto" aria-hidden="true" />}
            </>
        );
        if (onLocaleChange) {
            return (
                <button type="button" lang={lang} aria-current={current || undefined} onClick={() => onLocaleChange(lang)}>
                    {label}
                </button>
            );
        }
        return (
            <a hrefLang={lang} lang={lang} href={localePaths?.[lang] ?? localePath(market, lang, path)} aria-current={current ? "page" : undefined}>
                {label}
            </a>
        );
    }

    const tools = [
        ...(market.contractReview ? [{
            label: t("contractReview"), href: localePath(market, locale, "/contract-review"), icon: FileCheck2,
        }] : []),
        { label: t("taxCalculator"), href: calculatorPath(locale), icon: Landmark },
    ];

    return (
        <header className="eu-header">
            <a className="eu-skip" href="#main">{t("skip")}</a>
            <div className="eu-wrap">
                <a href={home}><Wordmark /></a>
                <nav aria-label={t("menu")} className="eu-nav">
                    <a href={home + "#how-it-works"}>{t("how")}</a>
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost">{t("tools")} <ChevronDown aria-hidden="true" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent portalled={false} align="start" sideOffset={10} onFocus={focusMenuEntry}>
                            {tools.map(({ label, href, icon: Icon }) => (
                                <DropdownMenuItem key={href} asChild>
                                    <a href={href}>
                                        <Icon aria-hidden="true" />
                                        {label}
                                        <ArrowRight className="eu-tool-arrow" aria-hidden="true" />
                                    </a>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <a href={market.communityUrl} target="_blank" rel="noopener noreferrer">{t("community")}</a>
                    <a href={home + "#about"}>{t("about")}</a>
                </nav>
                <div className="eu-actions">
                    {share && <ShareButton share={share} />}
                    {market.locales.length > 1 && (
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="eu-language" aria-label={t("language") + " (" + locale.toUpperCase() + ")"}>
                                    <Globe aria-hidden="true" /> {locale.toUpperCase()} <ChevronDown aria-hidden="true" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent portalled={false} align="end" sideOffset={10} onFocus={focusMenuEntry}>
                                {market.locales.map((lang) => (
                                    <DropdownMenuItem key={lang} asChild>
                                        {languageOption(lang)}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    <WaitlistButton compact />
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="ghost" className="eu-menu" aria-label={t("menu")}><Menu /></Button>
                        </SheetTrigger>
                        <SheetContent onCloseAutoFocus={restoreFocus} aria-describedby={undefined} closeLabel={t("close")} className="overflow-y-auto p-6">
                            <SheetHeader className="p-0"><SheetTitle>{t("menu")}</SheetTitle></SheetHeader>
                            <nav className="eu-sheet" aria-label={t("menu")}>
                                <SheetClose asChild><a onClick={rememberSection} href={home + "#how-it-works"}>{t("how")}</a></SheetClose>
                                <SheetClose asChild><a onClick={rememberSection} href={home + "#about"}>{t("about")}</a></SheetClose>
                                <SheetClose asChild><a href={market.communityUrl} target="_blank" rel="noopener noreferrer">{t("community")}</a></SheetClose>
                                <h3>{t("tools")}</h3>
                                {tools.map(({ label, href, icon: Icon }) => (
                                    <a key={href} href={href}><Icon aria-hidden="true" />{label}</a>
                                ))}
                                {market.locales.length > 1 && (
                                    <>
                                        <h3>{t("language")}</h3>
                                        {market.locales.map((lang) => (
                                            <SheetClose key={lang} asChild>{languageOption(lang)}</SheetClose>
                                        ))}
                                    </>
                                )}
                            </nav>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>
        </header>
    );
}
