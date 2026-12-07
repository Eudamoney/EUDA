"use client";

import { FormEvent, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    Accordion,
    Badge,
    Button,
    Callout,
    Card,
    Dialog,
    FileChip,
    FileDrop,
    Icon,
    Input,
    SummaryList,
    Tag,
} from "whitelabel-ds";
import type { Report } from "../api/contract-review/schema";
import { localePath } from "@/i18n/markets";
import { Header } from "./header";
import { useMarket } from "./market-context";
import { SiteFooter } from "./site-footer";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp";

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

function formatSize(bytes: number) {
    return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The contract review: upload a Spanish rental contract, get a tenant-facing report (app/api/contract-review). */
export function ContractReview() {
    const t = useTranslations("review");
    const tm = useReviewT();
    const locale = useLocale();
    const market = useMarket();
    const [files, setFiles] = useState<File[]>([]);
    const [status, setStatus] = useState<Status>("idle");
    const [error, setError] = useState<string | null>(null);
    const [report, setReport] = useState<Report | null>(null);
    const reportRef = useRef<HTMLDivElement>(null);
    const [askEmail, setAskEmail] = useState(false);

    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

    const addFiles = (picked: File[]) => {
        setError(null);
        // A PDF replaces whatever was chosen; photos add up (one contract can be several pages).
        const pdf = picked.find((f) => f.type === "application/pdf");
        setFiles((current) => (pdf ? [pdf] : [...current.filter((f) => f.type !== "application/pdf"), ...picked]));
    };

    const submit = async () => {
        if (files.length === 0) return setError(t("errors.no_file"));
        if (totalBytes > MAX_BYTES) return setError(t("errors.too_large"));
        setStatus("working");
        setError(null);
        // Ask for their email while the review runs. It looks like a step before the report, but it isn't one:
        // the review has already started and "Skip" closes it. Shown once per browser.
        if (!emailGiven()) setAskEmail(true);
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
            requestAnimationFrame(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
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
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    return (
        <div className="eu-page">
            <Header share={{ title: tm("title"), text: tm("shareText") }} />
            <main className="eu-wrap cr">
                <section className="cr-hero">
                    <span className="eu-eyebrow">{tm("eyebrow")}</span>
                    <h1 className="cr-title">{tm("title")}</h1>
                    <p className="eu-lead">{tm("lead")}</p>
                </section>

                {status !== "done" && (
                    <Card className="cr-upload">
                        <FileDrop
                            label={t("uploadLabel")}
                            help={t("uploadHelp")}
                            accept={ACCEPT}
                            multiple
                            disabled={status === "working"}
                            onFiles={addFiles}
                        >
                            {t("uploadPrompt")}
                        </FileDrop>
                        {files.length > 0 && (
                            <div className="cr-files">
                                {files.map((f, i) => (
                                    <FileChip
                                        key={`${f.name}-${i}`}
                                        name={f.name}
                                        meta={formatSize(f.size)}
                                        removeLabel={t("remove")}
                                        onRemove={status === "working" ? undefined : () => setFiles(files.filter((_, j) => j !== i))}
                                    />
                                ))}
                            </div>
                        )}
                        <p className="eu-note cr-privacy">
                            <Icon name="lock" size={14} /> {t("privacyNote")}{" "}
                            <a href={localePath(market, locale, "/privacy")}>{t("privacyLink")}</a>
                        </p>
                        {error && <Callout tone="error" role="alert">{error}</Callout>}
                        {status === "working" && (
                            <Callout title={t("working")} icon="hourglass" aria-live="polite">
                                {t("workingBody")}
                            </Callout>
                        )}
                        <Button size="lg" loading={status === "working"} onClick={submit} iconEnd={<Icon name="arrow-right" size={16} />}>
                            {t("submit")}
                        </Button>
                        <p className="eu-note">{tm("notAdvice")}</p>
                    </Card>
                )}

                {status === "done" && report && (
                    <div ref={reportRef} className="cr-report">
                        <ReportView report={report} />
                        <Callout title={tm("notAdvice")} icon="scale" />
                        <div className="cr-actions">
                            <Button variant="secondary" iconStart={<Icon name="printer" size={16} />} onClick={() => window.print()}>
                                {t("print")}
                            </Button>
                            <Button iconStart={<Icon name="refresh-cw" size={16} />} onClick={reset}>
                                {t("again")}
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
            <EmailGate open={askEmail} onClose={() => setAskEmail(false)} />
            <SiteFooter />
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
                    <Badge tone={VERDICT_TONE[report.verdict]} size="md" dot>
                        {t(`verdict.${report.verdict}`)}
                    </Badge>
                    <Tag>{tm(`leaseType.${report.leaseType}`)}</Tag>
                </div>
                <h2 className="cr-headline">{report.headline}</h2>
                <p className="eu-body">{report.summary}</p>
                <p className="eu-note">{report.leaseTypeExplanation}</p>
            </Card>

            <Card className="cr-card">
                <h2 className="cr-section-title">{t("keyTermsTitle")}</h2>
                <SummaryList rows={termRows} />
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
                                        <Badge tone={SEVERITY_TONE[f.severity]} size="md">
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
                                    {f.lawReference && <Tag icon={<Icon name="scale" size={14} />}>{f.lawReference}</Tag>}
                                </Card>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {report.suggestedChanges.length > 0 && (
                <section className="cr-card-plain">
                    <h2 className="cr-section-title">{t("changesTitle")}</h2>
                    <div className="cr-changes">
                        {report.suggestedChanges.map((c, i) => (
                            <Accordion key={i} summary={c.clause} name="changes" defaultOpen={i === 0}>
                                <blockquote className="cr-quote cr-quote--new">{c.suggestedText}</blockquote>
                                <p>
                                    <strong>{t("changeReason")}:</strong> {c.reason}
                                </p>
                            </Accordion>
                        ))}
                    </div>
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
                                    <Icon name="check" size={16} />
                                    {e}
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </div>

            {report.beyondThisCheck.length > 0 && (
                <Callout title={t("beyondTitle")}>
                    <ul className="cr-list">
                        {report.beyondThisCheck.map((b, i) => (
                            <li key={i}>{b}</li>
                        ))}
                    </ul>
                </Callout>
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
function EmailGate({ open, onClose }: { open: boolean; onClose: () => void }) {
    const t = useTranslations("review.gate");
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
        <Dialog open={open} size="sm" title={t("title")} description={t("body")} onClose={onClose}>
            <form className="cr-gate" onSubmit={submit}>
                <Input
                    type="email"
                    label={t("emailLabel")}
                    placeholder={t("placeholder")}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                />
                {error && (
                    <Callout tone="error" role="alert">
                        {error}
                    </Callout>
                )}
                <Button type="submit" variant="primary" iconEnd={<Icon name="arrow-right" size={16} />} disabled={sending}>
                    {t("submit")}
                </Button>
                <button type="button" className="cr-gate__skip" onClick={onClose}>
                    {t("skip")}
                </button>
                <p className="cr-gate__note">{t("note")}</p>
            </form>
        </Dialog>
    );
}
