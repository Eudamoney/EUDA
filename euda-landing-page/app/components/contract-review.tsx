"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, CircleCheck, CloudUpload, Copy, FileText, Info, LockKeyhole, Plus, Printer, RefreshCw, Scale, Wallet, X } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    FileUpload, FileUploadDropzone, FileUploadItem, FileUploadItemDelete, FileUploadItemMetadata, FileUploadList,
} from "@/components/ui/file-upload";
import { Spinner } from "@/components/ui/spinner";
import type { Report } from "../api/contract-review/schema";
import { localePath } from "@/i18n/markets";
import { Header } from "./header";
import { useMarket } from "./market-context";
import { ReviewSources } from "./review-sources";
import { WaitlistForm } from "./waitlist-form";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

type Status = "idle" | "working" | "done" | "error";
type Signup = "invite" | "dismissed" | "joined" | "joinedInline" | "returning";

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
    const uploadRef = useRef<HTMLDivElement>(null);
    const dropzoneRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const reportRef = useRef<HTMLDivElement>(null);
    const [signup, setSignup] = useState<Signup>("dismissed");

    const selected = files.length > 0;
    const isPdf = files[0]?.type === "application/pdf";
    const canAddPages = selected && !isPdf && files.length < 6;

    useEffect(() => {
        // Wait for the new panel to mount. An open dialog restores focus itself on close.
        if (document.querySelector('[role="dialog"]')) return;
        if (status === "working") progressRef.current?.focus();
        if (status === "done") reportRef.current?.focus();
        if (status === "error") dropzoneRef.current?.focus();
    }, [status]);

    const onJoined = () => {
        rememberEmail();
        setSignup(signup === "invite" ? "joined" : "joinedInline");
    };

    const rejectSelection = (reason: string) => {
        setError(selected ? t("errors.unchanged", { reason }) : reason);
    };

    const changeFiles = (next: File[]) => {
        const picked = next.filter((file) => !files.includes(file));
        // A PDF replaces whatever was chosen; photos add up (one contract can be several pages).
        const pdf = picked.find((f) => f.type === "application/pdf");
        if (pdf && picked.length > 1) return rejectSelection(t("errors.file_type"));
        const selection = pdf ? [pdf] : picked.length ? next.filter((f) => f.type !== "application/pdf") : next;
        if (selection.length > 6) return rejectSelection(t("errors.too_many_images"));
        if (selection.some((f) => !f.size)) return rejectSelection(t("errors.empty"));
        if (selection.reduce((sum, f) => sum + f.size, 0) > MAX_BYTES) return rejectSelection(t("errors.too_large"));
        setError(null);
        setFiles(selection);
        if (picked.length) {
            requestAnimationFrame(() => {
                const list = listRef.current;
                if (list && selection.length > 1) list.scrollTop = list.scrollHeight;
                uploadRef.current?.scrollIntoView({ block: "nearest" });
            });
        }
    };

    const submit = async () => {
        if (!selected || status === "working") return;
        setStatus("working");
        setError(null);
        // Joining the waitlist is optional and independent of the report.
        const returning = signup === "joined" || signup === "joinedInline" || signup === "returning" || emailGiven();
        setSignup(returning ? "returning" : "invite");
        const body = new FormData();
        files.forEach((f) => body.append("files", f));
        body.append("language", locale);
        try {
            const res = await fetch("/api/contract-review", { method: "POST", body });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.report) {
                const code = typeof data.error === "string" ? data.error : "failed";
                setError(t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.failed"));
                setStatus("error");
                return;
            }
            setReport(data.report as Report);
            setStatus("done");
        } catch {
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

                {(status === "idle" || status === "error") && (
                    <Card className="cr-upload" ref={uploadRef}>
                        <FileUpload
                            className={selected ? "cr-picker-selected" : undefined}
                            value={files}
                            onValueChange={changeFiles}
                            onFileReject={() => rejectSelection(t("errors.file_type"))}
                            rejectInvalidBatch
                            aria-label={t("uploadLabel")}
                            accept={ACCEPT}
                            multiple
                            invalid={Boolean(error)}
                        >
                            <div role="status" className="cr-selection" aria-atomic="true">
                                {selected && (
                                    <>
                                        {!error && <span className="cr-check"><Check aria-hidden="true" /></span>}
                                        <div>
                                            <h2 className="cr-section-title">{error ? t("uploadLabel") : t("ready")}</h2>
                                            <p className="eu-note">{isPdf ? t("pdfSelected") : t("photosSelected", { n: files.length })}</p>
                                        </div>
                                    </>
                                )}
                            </div>
                            <FileUploadDropzone ref={dropzoneRef} className="cr-dropzone">
                                {!selected ? (
                                    <>
                                        <CloudUpload aria-hidden="true" />
                                        <strong>{t("uploadPrompt")}</strong>
                                        <span className="eu-note">{t("uploadHelp")}</span>
                                    </>
                                ) : canAddPages ? (
                                    <><Plus aria-hidden="true" />{t("addPages")}</>
                                ) : (
                                    <><RefreshCw aria-hidden="true" />{t(isPdf ? "replace" : "replacePdf")}</>
                                )}
                            </FileUploadDropzone>
                            <FileUploadList ref={listRef} forceMount>
                                {files.map((file, i) => (
                                    <FileUploadItem key={i} value={file} readyLabel={t("selected")}>
                                        <FileText aria-hidden="true" />
                                        <FileUploadItemMetadata />
                                        <FileUploadItemDelete asChild onClick={() => dropzoneRef.current?.focus()}>
                                            <Button variant="ghost" size="icon-lg" aria-label={t("remove") + " " + file.name}>
                                                <X aria-hidden="true" />
                                            </Button>
                                        </FileUploadItemDelete>
                                    </FileUploadItem>
                                ))}
                            </FileUploadList>
                        </FileUpload>
                        {error && <Alert variant="destructive">{error}</Alert>}
                        {status === "error" && signup === "joined" && <JoinedNotice />}
                        <p className="eu-note cr-privacy">
                            <LockKeyhole className="inline" size={14} aria-hidden="true" /> {t(selected ? "reviewNotice" : "privacyNote")}{" "}
                            <a href={localePath(market, locale, "/privacy")} target="_blank" rel="noopener noreferrer">
                                {t("privacyLink")} <ArrowUpRight className="inline size-4" aria-hidden="true" />
                            </a>
                        </p>
                        {selected && (
                            <Button size="lg" className="eu-button" onClick={submit}>
                                {t("submit")} <ArrowRight aria-hidden="true" />
                            </Button>
                        )}
                        <p className="eu-note">{tm("notAdvice")}</p>
                    </Card>
                )}

                {status === "working" && (
                    <Card ref={progressRef} tabIndex={-1} className="cr-progress" role="status">
                        <Spinner aria-hidden="true" className="size-8 text-brand-ink" />
                        <h2 className="cr-section-title">{t("working")}</h2>
                        <p className="eu-body">{t("workingBody")}</p>
                        {signup === "joined" && <JoinedNotice />}
                    </Card>
                )}

                {status === "done" && report && (
                    <div ref={reportRef} tabIndex={-1} className="cr-report">
                        {signup === "joined" && <JoinedNotice />}
                        <ReportView report={report} />
                        {report.isRentalContract && signup === "dismissed" && (
                            <Card className="cr-invite">
                                <h2 className="cr-section-title"><Wallet aria-hidden="true" />{t("gate.title")}</h2>
                                <p className="eu-body">{t("gate.body")}</p>
                                <WaitlistForm emailOnly note={t("gate.note")} onJoined={onJoined} />
                            </Card>
                        )}
                        {signup === "joinedInline" && <JoinedNotice />}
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
            <ReviewInvitation open={signup === "invite" && (status === "working" || status === "done")}
                ready={status === "done"} onJoined={onJoined} onClose={() => setSignup("dismissed")}
                onRestoreFocus={() => (reportRef.current ?? progressRef.current ?? dropzoneRef.current)?.focus()} />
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
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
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
                {market.id === "es" && (
                    <p className="eu-note cr-edition-note"><Info aria-hidden="true" />{t("editionNote")}</p>
                )}
                {(report.findings.length > 0 || report.suggestedChanges.length > 0) && (
                    <nav className="cr-shortcuts" aria-label={t("jumpTo")}>
                        {report.findings.length > 0 && (
                            <a href="#review-findings">{t("jumpFindings", { n: report.findings.length })}<ArrowDown aria-hidden="true" /></a>
                        )}
                        {report.suggestedChanges.length > 0 && (
                            <a href="#review-changes">{t("jumpChanges", { n: report.suggestedChanges.length })}<ArrowDown aria-hidden="true" /></a>
                        )}
                    </nav>
                )}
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

            <section id="review-findings" tabIndex={-1} aria-labelledby="review-findings-title" className="cr-card-plain">
                <h2 id="review-findings-title" className="cr-section-title">{t("findingsTitle")}</h2>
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
                                        <strong>{t("whatToDo")}</strong> {f.whatToDo}
                                    </p>
                                    {f.lawReference && <ReviewSources citation={f.lawReference} />}
                                </Card>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {report.suggestedChanges.length > 0 && (
                <section id="review-changes" tabIndex={-1} aria-labelledby="review-changes-title" className="cr-card-plain">
                    <h2 id="review-changes-title" className="cr-section-title">{t("changesTitle")}</h2>
                    <Accordion type="single" collapsible defaultValue="0" className="cr-edits">
                        {report.suggestedChanges.map((c, i) => (
                            <AccordionItem key={i} value={String(i)}>
                                <AccordionTrigger>{c.clause}</AccordionTrigger>
                                <AccordionContent>
                                    <SuggestedChange change={c} />
                                    <CopySuggestion text={c.suggestedText} />
                                </AccordionContent>
                            </AccordionItem>
                        ))}
                    </Accordion>
                    {/* Closed accordion panels are unmounted. Include every suggestion in saved copies. */}
                    <div className="cr-print-edits">
                        {report.suggestedChanges.map((change, i) => (
                            <div key={i}>
                                <h3 className="cr-finding__title">{change.clause}</h3>
                                <SuggestedChange change={change} />
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {(report.questionsForLandlord.length > 0 || report.evidenceChecklist.length > 0) && (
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
            )}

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

function SuggestedChange({ change }: { change: Report["suggestedChanges"][number] }) {
    const t = useTranslations("review");
    return (
        <>
            <blockquote className="cr-quote">{change.suggestedText}</blockquote>
            <p className="cr-todo"><strong>{t("changeReason")}</strong> {change.reason}</p>
        </>
    );
}

function CopySuggestion({ text }: { text: string }) {
    const t = useTranslations("review");
    const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
    useEffect(() => {
        if (state !== "copied") return;
        const timer = window.setTimeout(() => setState("idle"), 3000);
        return () => window.clearTimeout(timer);
    }, [state]);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setState("copied");
        } catch {
            setState("failed");
        }
    }

    return (
        <>
            <Button type="button" variant="secondary" onClick={copy}>
                {state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {t("copyChange")}
            </Button>
            <p className="eu-note" role="status">
                {state === "copied" ? t("copied") : state === "failed" ? t("copyFailed") : ""}
            </p>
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

function JoinedNotice() {
    const t = useTranslations("waitlist");
    return (
        <div className="cr-joined" role="status">
            <CircleCheck aria-hidden="true" />
            <p><strong>{t("success")}</strong> {t("successBody")}</p>
        </div>
    );
}

function ReviewInvitation({ open, ready, onClose, onJoined, onRestoreFocus }: {
    open: boolean;
    ready: boolean;
    onClose: () => void;
    onJoined: () => void;
    onRestoreFocus: () => void;
}) {
    const t = useTranslations("review");
    const nav = useTranslations("nav");
    return (
        <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
            <DialogContent className="eu-dialog cr-dialog" closeLabel={nav("close")} onCloseAutoFocus={(event) => {
                event.preventDefault();
                onRestoreFocus();
            }}>
                <div className="cr-dialog-status" role="status">
                    {ready ? <CircleCheck aria-hidden="true" /> : <Spinner aria-hidden="true" />}
                    {ready ? t("gate.ready") : t("working")}
                </div>
                <DialogHeader>
                    <DialogTitle>{t("gate.title")}</DialogTitle>
                    <DialogDescription>{t("gate.body")}</DialogDescription>
                </DialogHeader>
                <WaitlistForm emailOnly note={t("gate.note")} onJoined={onJoined} />
                <Button type="button" variant="ghost" className="cr-skip" onClick={onClose}>
                    {ready ? t("gate.view") : t("gate.skip")}
                </Button>
            </DialogContent>
        </Dialog>
    );
}
