"use client";

import { FormEvent, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ArrowUpRight, Check, CloudUpload, FileText, LockKeyhole, Printer, RefreshCw, Scale, X } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    FileUpload, FileUploadDropzone, FileUploadItem, FileUploadItemDelete, FileUploadItemMetadata, FileUploadList,
} from "@/components/ui/file-upload";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { Report } from "../api/contract-review/schema";
import { localePath } from "@/i18n/markets";
import { Header } from "./header";
import { useMarket } from "./market-context";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

type Status = "idle" | "working" | "done" | "error";

const VERDICT_TONE = { looks_fair: "success", some_concerns: "warning", serious_concerns: "critical" } as const;
const SEVERITY_TONE = { illegal: "critical", high_risk: "warning", negotiate: "info", missing: "neutral" } as const;

/**
 * The review's copy, with per-market overrides: a key under review.<market> (e.g. review.uk.lead) wins over
 * the shared one, so the UK site can talk about English law while Spain's English pages keep theirs.
 */
function useReviewT() {
    const t = useTranslations("review");
    const market = useMarket();
    const tr = t as unknown as ((key: string, values?: Record<string, string | number>) => string) & { has: (key: string) => boolean };
    return (key: string, values?: Record<string, string | number>) =>
        tr.has(`${market.id}.${key}`) ? tr(`${market.id}.${key}`, values) : tr(key, values);
}

/** The contract review: upload a rental contract, get a tenant-facing report (app/api/contract-review). */
export function ContractReview() {
    const t = useTranslations("review");
    const tm = useReviewT();
    const locale = useLocale();
    const market = useMarket();
    const [files, setFiles] = useState<File[]>([]);
    const [status, setStatus] = useState<Status>("idle");
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<Report | null>(null);
    const dropzoneRef = useRef<HTMLDivElement>(null);
    const reportRef = useRef<HTMLDivElement>(null);
    const [askEmail, setAskEmail] = useState(false);

    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

    const changeFiles = (next: File[]) => {
        const picked = next.filter((file) => !files.includes(file));
        setError(null);
        // A PDF replaces whatever was chosen; photos add up (one contract can be several pages).
        const pdf = picked.find((f) => f.type === "application/pdf");
        const selection = pdf ? [pdf] : picked.length ? next.filter((f) => f.type !== "application/pdf") : next;
        if (selection.length > 6) return setError(t("errors.too_many_images"));
        setFiles(selection);
    };

    const submit = async () => {
        if (files.length === 0) {
            dropzoneRef.current?.focus();
            return setError(t("errors.no_file"));
        }
        if (totalBytes > MAX_BYTES) return setError(t("errors.too_large"));
        setStatus("working");
        setError(null);
        // Joining the waitlist is optional and independent of the report.
        if (!emailGiven()) setAskEmail(true);
        const body = new FormData();
        files.forEach((f) => body.append("files", f));
        body.append("language", locale);
        try {
            const res = await fetch("/api/contract-review", { method: "POST", body });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.report) {
                setAskEmail(false);
                const code = typeof data.error === "string" ? data.error : "failed";
                setError(t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.failed"));
                setStatus("error");
                return;
            }
            setReport(data.report as Report);
            setStatus("done");
            requestAnimationFrame(() => reportRef.current?.focus());
        } catch {
            setAskEmail(false);
            setError(t("errors.failed"));
            setStatus("error");
        }
    };

    const reset = () => {
        setFiles([]);
        setReport(null);
        setStatus("idle");
        setError(null);
        requestAnimationFrame(() => dropzoneRef.current?.focus());
    };

    return (
        <div className="eu-page">
            <Header path="/contract-review" share={{ title: tm("title"), text: tm("shareText") }} />
            <main id="main" tabIndex={-1} className="eu-wrap cr">
                <section className="cr-hero">
                    <span className="eu-eyebrow">{tm("eyebrow")}</span>
                    <h1 className="cr-title">{tm("title")}</h1>
                    <p className="eu-lead">{tm("lead")}</p>
                </section>

                {status !== "done" && (
                    <Card className="cr-upload">
                        <FileUpload
                            value={files}
                            onValueChange={changeFiles}
                            onFileReject={() => setError(t("errors.file_type"))}
                            aria-label={t("uploadLabel")}
                            accept={ACCEPT}
                            multiple
                            invalid={Boolean(error)}
                            disabled={status === "working"}
                        >
                            <FileUploadDropzone ref={dropzoneRef} className="cr-dropzone">
                                <CloudUpload aria-hidden="true" />
                                <strong>{t("uploadPrompt")}</strong>
                                <span className="eu-note">{t("uploadHelp")}</span>
                            </FileUploadDropzone>
                            <FileUploadList forceMount>
                                {files.map((file, i) => (
                                    <FileUploadItem key={i} value={file} readyLabel={t("ready")}>
                                        <FileText aria-hidden="true" />
                                        <FileUploadItemMetadata />
                                        <FileUploadItemDelete asChild onClick={() => dropzoneRef.current?.focus()}>
                                            <Button variant="ghost" size="icon-lg" disabled={status === "working"} aria-label={t("remove") + " " + file.name}>
                                                <X aria-hidden="true" />
                                            </Button>
                                        </FileUploadItemDelete>
                                    </FileUploadItem>
                                ))}
                            </FileUploadList>
                        </FileUpload>
                        <p className="eu-note cr-privacy">
                            <LockKeyhole className="inline" size={14} aria-hidden="true" /> {t("privacyNote")}{" "}
                            <a href={localePath(market, locale, "/privacy")} target="_blank" rel="noopener noreferrer">
                                {t("privacyLink")} <ArrowUpRight className="inline size-4" aria-hidden="true" />
                            </a>
                        </p>
                        {error && <Alert variant="destructive">{error}</Alert>}
                        {status === "working" && (
                            <Alert role="status">
                                <Spinner aria-hidden="true" />
                                <AlertTitle>{t("working")}</AlertTitle>
                                <AlertDescription>{t("workingBody")}</AlertDescription>
                            </Alert>
                        )}
                        <Button size="lg" disabled={status === "working"} onClick={submit}>
                            {t("submit")} <ArrowRight aria-hidden="true" />
                        </Button>
                        <p className="eu-note">{tm("notAdvice")}</p>
                    </Card>
                )}

                {status === "done" && report && (
                    <div ref={reportRef} tabIndex={-1} className="cr-report">
                        <ReportView report={report} />
                        <Alert role="note"><Scale aria-hidden="true" /><AlertTitle>{tm("notAdvice")}</AlertTitle></Alert>
                        <div className="cr-actions">
                            <Button variant="secondary" onClick={() => window.print()}>
                                <Printer aria-hidden="true" />{t("print")}
                            </Button>
                            <Button onClick={reset}>
                                <RefreshCw aria-hidden="true" />{t("again")}
                            </Button>
                        </div>
                    </div>
                )}

                {status !== "done" && (
                    <section className="cr-how">
                        <h2 className="eu-h2">{t("howTitle")}</h2>
                        <ol className="cr-steps" role="list">
                            {([1, 2, 3] as const).map((n) => (
                                <li key={n} className="cr-step">
                                    <span className="cr-step__n" aria-hidden="true">{n}</span>
                                    <div>
                                        <h3 className="cr-step__title">{t(`how${n}Title`)}</h3>
                                        <p className="eu-body">{tm(`how${n}Body`)}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </section>
                )}
            </main>
            <EmailGate open={askEmail} onClose={() => setAskEmail(false)}
                onRestoreFocus={() => (reportRef.current ?? dropzoneRef.current)?.focus()} />
        </div>
    );
}

function ReportView({ report }: { report: Report }) {
    const t = useTranslations("review");
    const tm = useReviewT();
    const locale = useLocale();
    const market = useMarket();
    const money = new Intl.NumberFormat(market.id === "uk" ? "en-GB" : locale, {
        style: "currency",
        currency: market.currency,
        maximumFractionDigits: 0,
    });

    if (!report.isRentalContract) {
        return (
            <Card className="cr-card">
                <h2 className="eu-h2">{t("notContractTitle")}</h2>
                {report.notContractReason && <p className="eu-body">{report.notContractReason}</p>}
            </Card>
        );
    }

    const k = report.keyTerms;
    const stated = (v: string | null) => v ?? t("terms.notStated");
    const termRows = [
        { label: t("terms.monthlyRent"), value: k.monthlyRent !== null ? money.format(k.monthlyRent) : t("terms.notStated") },
        {
            label: tm("terms.deposit"),
            value:
                k.deposit !== null
                    ? `${money.format(k.deposit)}${
                          k.depositWeeks !== null
                              ? ` · ${t("terms.weeks", { n: k.depositWeeks })}`
                              : k.depositMonths !== null
                                ? ` · ${t("terms.months", { n: k.depositMonths })}`
                                : ""
                      }`
                    : t("terms.notStated"),
        },
        { label: t("terms.extraGuarantees"), value: stated(k.extraGuarantees) },
        { label: t("terms.startDate"), value: stated(k.startDate) },
        { label: t("terms.duration"), value: stated(k.duration) },
        { label: t("terms.rentUpdate"), value: stated(k.rentUpdate) },
        { label: t("terms.tenantPays"), value: k.tenantPays.length ? k.tenantPays.join(", ") : t("terms.notStated") },
        {
            label: t("terms.agencyFees"),
            value: k.agencyFeesOnTenant === null ? t("terms.notStated") : k.agencyFeesOnTenant ? t("terms.yes") : t("terms.no"),
        },
        { label: t("terms.noticeToLeave"), value: stated(k.noticeToLeave) },
        ...(k.region ? [{ label: tm("terms.region"), value: k.region }] : []),
    ];

    return (
        <>
            <Card className="cr-card cr-verdict">
                <span className="eu-eyebrow">{t("reportTitle")}</span>
                <div className="cr-badges">
                    <Badge variant="secondary" data-tone={VERDICT_TONE[report.verdict]}>
                        {t(`verdict.${report.verdict}`)}
                    </Badge>
                    <Badge variant="outline">{tm(`leaseType.${report.leaseType}`)}</Badge>
                </div>
                <h2 className="cr-headline">{report.headline}</h2>
                <p className="eu-body">{report.summary}</p>
                <p className="eu-note">{report.leaseTypeExplanation}</p>
            </Card>

            <Card className="cr-card">
                <h2 className="cr-section-title">{t("keyTermsTitle")}</h2>
                <dl className="divide-y">
                    {termRows.map(({ label, value }) => (
                        <div className="cr-term" key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
            </Card>

            <section className="cr-card-plain">
                <h2 className="cr-section-title">{t("findingsTitle")}</h2>
                {report.findings.length === 0 ? (
                    <p className="eu-body">{t("noFindings")}</p>
                ) : (
                    <ul className="cr-findings" role="list">
                        {report.findings.map((f, i) => (
                            <li key={i}>
                                <Card className="cr-finding">
                                    <div className="cr-finding__head">
                                        <Badge variant="secondary" data-tone={SEVERITY_TONE[f.severity]}>
                                            {t(`severity.${f.severity}`)}
                                        </Badge>
                                        <h3 className="cr-finding__title">{f.title}</h3>
                                    </div>
                                    {f.clause && (
                                        <blockquote className="cr-quote">
                                            <span className="eu-eyebrow">{t("clause")}</span>
                                            {f.clause}
                                        </blockquote>
                                    )}
                                    <p className="eu-body">{f.explanation}</p>
                                    <p className="cr-todo">
                                        <strong>{t("whatToDo")}:</strong> {f.whatToDo}
                                    </p>
                                    {f.lawReference && <Badge variant="outline"><Scale aria-hidden="true" />{f.lawReference}</Badge>}
                                </Card>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {report.suggestedChanges.length > 0 && (
                <section className="cr-card-plain">
                    <h2 className="cr-section-title">{t("changesTitle")}</h2>
                    <Accordion type="single" collapsible defaultValue="0">
                        {report.suggestedChanges.map((c, i) => (
                            <AccordionItem key={i} value={String(i)}>
                                <AccordionTrigger>{c.clause}</AccordionTrigger>
                                <AccordionContent>
                                    <blockquote className="cr-quote">{c.suggestedText}</blockquote>
                                    <p><strong>{t("changeReason")}:</strong> {c.reason}</p>
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                </section>
            )}

            <div className="cr-two">
                {report.questionsForLandlord.length > 0 && (
                    <Card className="cr-card">
                        <h2 className="cr-section-title">{t("questionsTitle")}</h2>
                        <ul className="cr-list">
                            {report.questionsForLandlord.map((q, i) => (
                                <li key={i}>{q}</li>
                            ))}
                        </ul>
                    </Card>
                )}
                {report.evidenceChecklist.length > 0 && (
                    <Card className="cr-card">
                        <h2 className="cr-section-title">{t("evidenceTitle")}</h2>
                        <ul className="cr-list cr-list--check">
                            {report.evidenceChecklist.map((e, i) => (
                                <li key={i}>
                                    <Check size={16} aria-hidden="true" />
                                    {e}
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </div>

            {report.beyondThisCheck.length > 0 && (
                <Alert role="note">
                    <AlertTitle>{t("beyondTitle")}</AlertTitle>
                    <ul className="cr-list">
                        {report.beyondThisCheck.map((b, i) => (
                            <li key={i}>{b}</li>
                        ))}
                    </ul>
                </Alert>
            )}
        </>
    );
}

const EMAIL_KEY = "euda-review-email";

function emailGiven() {
    try {
        return localStorage.getItem(EMAIL_KEY) === "1";
    } catch {
        return false;
    }
}

function rememberEmail() {
    try {
        localStorage.setItem(EMAIL_KEY, "1");
    } catch {
        // Private browsing can block storage: they may be asked again next time.
    }
}

/**
 * The email pop-up shown when a contract goes in. The email joins the EUDA waitlist (app/api/waitlist).
 * It doesn't hold anything back: the report shows when it's ready whether or not they answer.
 */
function EmailGate({ open, onClose, onRestoreFocus }: { open: boolean; onClose: () => void; onRestoreFocus: () => void }) {
    const t = useTranslations("review.gate");
    const waitlist = useTranslations("waitlist");
    const nav = useTranslations("nav");
    const locale = useLocale();
    const market = useMarket();
    const [email, setEmail] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function submit(e: FormEvent) {
        e.preventDefault();
        if (!email.trim()) return;
        setSending(true);
        setError(null);
        try {
            const res = await fetch("/api/waitlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, city: "", market: market.id, language: locale }),
            });
            if (res.ok) {
                rememberEmail();
                onClose();
            } else {
                setError(res.status === 400 ? t("invalid") : t("failed"));
            }
        } catch {
            setError(t("failed"));
        } finally {
            setSending(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
            <DialogContent className="eu-dialog" closeLabel={nav("close")} onCloseAutoFocus={(event) => {
                event.preventDefault();
                onRestoreFocus();
            }}>
                <DialogHeader>
                    <DialogTitle>{t("title")}</DialogTitle>
                    <DialogDescription>{t("body")}</DialogDescription>
                </DialogHeader>
                <form className="grid gap-3" onSubmit={submit}>
                    <Label htmlFor="review-email">{t("emailLabel")}</Label>
                    <Input
                        id="review-email"
                        type="email"
                        placeholder={t("placeholder")}
                        autoComplete="email"
                        value={email}
                        aria-invalid={error === t("invalid")}
                        aria-describedby={error ? "review-email-error" : undefined}
                        onChange={(e) => { setError(null); setEmail(e.target.value); }}
                        required
                    />
                    {error && <Alert id="review-email-error" variant="destructive">{error}</Alert>}
                    <Button type="submit" disabled={sending}>
                        {t("submit")} {sending ? <Spinner aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                    </Button>
                    <Button type="button" variant="outline" onClick={onClose}>{t("skip")}</Button>
                    <p className="eu-note text-center">
                        {t("note")}{" "}
                        <a className="underline underline-offset-4" href={localePath(market, locale, "/privacy")}
                            target="_blank" rel="noopener noreferrer">
                            {waitlist("privacy")} <ArrowUpRight className="inline size-4" aria-hidden="true" />
                        </a>
                    </p>
                </form>
            </DialogContent>
        </Dialog>
    );
}
