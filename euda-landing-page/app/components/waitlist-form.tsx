"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ArrowUpRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { localePath } from "@/i18n/markets";
import { useMarket } from "./market-context";

export function WaitlistButton({ compact = false }: { compact?: boolean }) {
    const t = useTranslations();
    const [joined, setJoined] = useState(false);
    const Icon = compact ? ArrowUpRight : ArrowRight;

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button className={compact ? "eu-button eu-button--nav" : "eu-button"}>
                    {compact ? t("nav.joinWaitlist") : t("waitlist.button")}
                    <Icon aria-hidden="true" />
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t("nav.close")} className="eu-dialog">
                <DialogHeader>
                    {joined && <CircleCheck className="mb-3 size-10 text-brand-ink" aria-hidden="true" />}
                    <DialogTitle>{joined ? t("waitlist.success") : t("waitlist.title")}</DialogTitle>
                    <DialogDescription role={joined ? "status" : undefined}>
                        {joined ? t("waitlist.successBody") : t("waitlist.description")}
                    </DialogDescription>
                </DialogHeader>
                {joined ? (
                    <DialogClose asChild><Button autoFocus>{t("nav.close")}</Button></DialogClose>
                ) : (
                    <WaitlistForm onJoined={() => setJoined(true)} />
                )}
            </DialogContent>
        </Dialog>
    );
}

export function WaitlistForm({ onJoined, emailOnly = false, note }: {
    onJoined: () => void;
    emailOnly?: boolean;
    note?: string;
}) {
    const t = useTranslations("waitlist");
    const locale = useLocale();
    const market = useMarket();
    const email = useRef<HTMLInputElement>(null);
    const formId = useId();
    const emailId = emailOnly ? formId : "signup-email";
    const errorId = emailOnly ? `${formId}-error` : "signup-error";
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<"invalidEmail" | "genericError" | null>(null);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (loading) return;
        const form = new FormData(e.currentTarget);
        setError(null);
        setLoading(true);
        try {
            const res = await fetch("/api/waitlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: form.get("email"), city: form.get("city") ?? "", market: market.id, language: locale,
                }),
            });
            if (res.ok) {
                onJoined();
            } else {
                if (res.status === 400) email.current?.focus();
                setError(res.status === 400 ? "invalidEmail" : "genericError");
            }
        } catch {
            setError("genericError");
        } finally {
            setLoading(false);
        }
    }

    return (
        <form className={emailOnly ? "cr-signup" : "grid gap-5"} onSubmit={handleSubmit}>
            <div className="grid gap-2">
                <Label htmlFor={emailId}>{t("emailLabel")}</Label>
                <Input ref={email} name="email" id={emailId} type="email" placeholder={t("placeholder")} autoComplete="email"
                    required aria-invalid={error === "invalidEmail"} aria-describedby={error ? errorId : undefined}
                    onChange={() => setError(null)} />
            </div>
            {!emailOnly && (
                <div className="grid gap-2">
                    <Label htmlFor="signup-city">{t("cityLabel")}</Label>
                    <Input name="city" id="signup-city" type="text" autoComplete="address-level2" />
                </div>
            )}
            {error && <p className="text-destructive" id={errorId} role="alert">{t(error)}</p>}
            <Button type="submit" className="eu-button" disabled={loading}>
                {loading ? <><Spinner aria-hidden="true" />{t("joining")}</> : <>{t("button")}<ArrowRight aria-hidden="true" /></>}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
                {note && <>{note}{" "}</>}
                <a className="underline underline-offset-4" href={localePath(market, locale, "/privacy")}
                    target="_blank" rel="noopener noreferrer">
                    {t("privacy")} <ArrowUpRight className="inline size-4" aria-hidden="true" />
                </a>
            </p>
        </form>
    );
}
