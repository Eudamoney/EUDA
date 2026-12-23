import { expect, test, type Page } from "@playwright/test";
import type { Report } from "../app/api/contract-review/schema";
import { lawReferences } from "../lib/law-references";

const pdf = { name: "sample.pdf", mimeType: "application/pdf", buffer: Buffer.from("sample") };
const photo = { ...pdf, name: "page.jpg", mimeType: "image/jpeg" };

const report: Report = {
    isRentalContract: true, notContractReason: null, leaseType: "primary_residence",
    leaseTypeExplanation: "Sample tenancy", verdict: "looks_fair", headline: "Sample report", summary: "Review complete.",
    keyTerms: {
        monthlyRent: 900, deposit: 900, depositMonths: 1, depositWeeks: null, extraGuarantees: null,
        startDate: null, duration: null, rentUpdate: null, tenantPays: [], agencyFeesOnTenant: null,
        noticeToLeave: null, region: null,
    },
    findings: [], suggestedChanges: [], questionsForLandlord: [], evidenceChecklist: [], beyondThisCheck: [],
};

async function startReview(page: Page) {
    // Let each test decide when the report arrives, independent of the waitlist request.
    let finish!: () => void;
    const ready = new Promise<void>(resolve => { finish = resolve; });
    const signups: unknown[] = [];
    await page.route("**/api/contract-review", async route => {
        await ready;
        await route.fulfill({ json: { report } });
    });
    await page.route("**/api/waitlist", async route => {
        signups.push(route.request().postDataJSON());
        await route.fulfill({ status: 201, json: {} });
    });
    await page.goto("/en/contract-review");
    await page.locator("input[type=file]").setInputFiles(pdf);
    await page.getByRole("button", { name: "Check my contract" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Reading your contract…")).toBeVisible();
    return { finish, signups, dialog };
}

test("choosing a file replaces the dropzone prompt with a ready state and an explicit next step", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    let requests = 0;
    await page.route("**/api/contract-review", route => { requests++; return route.abort(); });
    await page.goto("/en/contract-review");
    const submit = page.getByRole("button", { name: "Check my contract" });
    const prompt = page.getByRole("button", { name: /Drag your contract/ });
    await expect(submit).toHaveCount(0);
    const chooser = page.waitForEvent("filechooser");
    await prompt.press("Enter");
    await (await chooser).setFiles(pdf);
    await expect(prompt).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Ready to check" })).toBeVisible();
    await expect(submit).toBeInViewport({ ratio: 1 });
    const replace = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Replace file" }).click();
    await (await replace).setFiles(photo);
    await expect(page.getByText(pdf.name)).toHaveCount(0);
    const add = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Add pages" }).click();
    await (await add).setFiles({ ...photo, name: "page-2.jpg" });
    await expect(page.getByText("2 of 6 photos selected")).toBeVisible();
    await page.getByRole("button", { name: "Remove page-2.jpg" }).click();
    await page.getByRole("button", { name: "Remove page.jpg" }).click();
    await expect(prompt).toBeFocused();
    await expect(submit).toHaveCount(0);
    expect(requests).toBe(0);
});

test("incompatible, empty or oversized selections are rejected before showing ready", async ({ page }) => {
    await page.goto("/contract-review");
    const file = page.locator("input[type=file]");
    const alert = page.getByRole("main").getByRole("alert");
    const ready = page.getByRole("heading", { name: "Listo para revisar" });
    await file.setInputFiles([photo, pdf]);
    await expect(alert).toContainText("No las dos cosas");
    await expect(ready).toHaveCount(0);
    await file.setInputFiles({ ...pdf, buffer: Buffer.alloc(0) });
    await expect(alert).toContainText("vacío");
    await file.setInputFiles({ ...pdf, buffer: Buffer.alloc(4 * 1024 * 1024 + 1) });
    await expect(alert).toContainText("4 MB");
    await expect(page.getByRole("button", { name: "Revisar mi contrato" })).toHaveCount(0);
    await file.setInputFiles(pdf);
    await expect(ready).toBeVisible();
    await expect(alert).toHaveCount(0);
    await file.setInputFiles([photo, { ...photo, mimeType: "text/plain", name: "notes.txt" }]);
    await expect(alert).toContainText("Se mantiene tu selección anterior");
    await expect(ready).toHaveCount(0);
    await expect(page.getByText(pdf.name)).toBeVisible();
    await expect(page.getByText(photo.name)).toHaveCount(0);
});

test("skipping signup leaves the review running and offers an optional email form after the report", async ({ page }) => {
    const { finish, signups, dialog } = await startReview(page);
    await dialog.getByRole("button", { name: "Continue without signing up" }).click();
    await expect(page.locator(".cr-progress")).toBeFocused();
    finish();
    await expect(page.locator(".cr-report")).toBeFocused();
    await expect(page.getByRole("heading", { name: report.headline })).toBeVisible();
    await expect(page.locator(".cr-sources, .cr-shortcuts, .cr-edits")).toHaveCount(0);
    expect(signups).toEqual([]);
    const invitation = page.locator(".cr-invite");
    await invitation.getByLabel("Email").fill("reader@example.org");
    await invitation.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(page.getByText("You're on the list!")).toBeVisible();
    expect(signups).toEqual([{ email: "reader@example.org", city: "", market: "es", language: "en" }]);
    await expect(invitation).toHaveCount(0);
    await page.reload();
    await page.locator("input[type=file]").setInputFiles(pdf);
    await page.getByRole("button", { name: "Check my contract" }).click();
    await expect(page.locator(".cr-report")).toBeFocused();
    await expect(dialog).toHaveCount(0);
    await expect(invitation).toHaveCount(0);
    expect(signups).toHaveLength(1);
});

test("maps only supported provisions to official sources in the correct jurisdiction", () => {
    const boe = "https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003";
    expect(lawReferences("es", "Artículos 6 y 9.1 de la LAU; LAU art. 6; Article 36 of the Ley 29/1994.").map(r => r.href))
        .toEqual([boe + "#a6", boe + "#a9", boe + "#a36"]);
    expect(lawReferences("es", "RDL 29/2026 disposición final quinta; Art. 21 bis LAU; Ley 12/1997 (Madrid) art. 3; IRAV").map(r => r.href)).toEqual([
        "https://www.boe.es/buscar/act.php?id=BOE-A-2026-20823#df-5",
        boe + "#a2-2",
        "https://www.boe.es/buscar/act.php?id=BOE-A-1998-7942#a3",
        "https://www.boe.es/buscar/doc.php?id=BOE-A-2024-26685",
    ]);
    expect(lawReferences("uk", "Housing Act 2004 ss.212–215").map(r => r.href))
        .toEqual([212, 213, 214, 215].map(n => "https://www.legislation.gov.uk/ukpga/2004/34/section/" + n));
    expect(lawReferences("uk", "Housing Act 1988, s.4B; Landlord & Tenant Act 1985 section 11; Renters’ Rights Act 2025, s.56").map(r => r.href))
        .toEqual(["1988/50/section/4B", "1985/70/section/11", "2025/26/section/56"].map(path => "https://www.legislation.gov.uk/ukpga/" + path));
    for (const citation of ["Housing Act 1988, s.4B", "Art. 22 bis LAU", "LAU disposición transitoria novena", "LAU art. 42", "LAU art. 21.99", "LAU art. 6 https://example.org", "STS 123/2020"]) {
        expect(lawReferences("es", citation)).toEqual([{ label: citation }]);
    }
    for (const citation of ["LAU art. 21", "Housing Act 2004, s.999", "Housing Act 2004, s.213(99)", "Tenant Fees Act 2019, Sch. 1 para 30", "https://example.org"]) {
        expect(lawReferences("uk", citation)).toEqual([{ label: citation }]);
    }
});

async function showReport(page: Page, path: string, lawReference: string) {
    const finding: Report["findings"][number] = {
        title: "Check the deposit", severity: "negotiate", clause: "Clause 5", lawReference,
        explanation: "Deposit terms", whatToDo: "Confirm the amount.",
    };
    const sample: Report = {
        ...report,
        findings: [finding, { ...finding, title: "Missing term", severity: "missing", clause: null, lawReference: null }],
        suggestedChanges: [
            { clause: "Deposit", suggestedText: "First replacement.", reason: "First reason." },
            { clause: "Repairs", suggestedText: "Second replacement.", reason: "Second reason." },
        ],
    };
    await page.addInitScript(() => localStorage.setItem("euda-review-email", "1"));
    await page.route("**/api/contract-review", route => route.fulfill({ json: { report: sample } }));
    await page.goto(path);
    await page.locator("input[type=file]").setInputFiles(pdf);
    await page.locator(".cr-upload > button").click();
    await expect(page.locator(".cr-report")).toBeFocused();
    await expect(page.locator(".cr-finding").last().locator(".cr-sources, .cr-quote")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("a Spanish finding links to both BOE editions and keeps unknown citations as text", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await showReport(page, "/contract-review", "LAU art. 36.1; Art. 6 de la LAU; STS sin identificar");
    await expect(page.locator(".cr-verdict")).toContainText("13 de noviembre de 2026");
    await expect(page.locator(".cr-term").nth(1)).toContainText("1 mes");
    await page.getByRole("link", { name: "2 puntos a revisar" }).press("Enter");
    await expect(page.locator("#review-findings")).toBeFocused();
    const sources = page.locator(".cr-sources");
    await expect(sources.getByRole("link")).toHaveCount(4);
    const current = sources.getByRole("link", { name: /LAU art\. 36\.1 BOE/ });
    await expect(current).toHaveAttribute("href", "https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003#a36");
    await expect(current).toHaveAttribute("target", "_blank");
    await expect(current).toHaveAttribute("rel", "noopener noreferrer");
    await expect(sources.getByRole("link", { name: /Versión de noviembre de 2026 LAU art\. 36/ }))
        .toHaveAttribute("href", "https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003&p=20261113&tn=1#a36");
    await expect(sources.getByText("STS sin identificar")).toBeVisible();
});

test("October 2026 citations link to the right BOE text, including older wording", async ({ page }) => {
    await showReport(page, "/contract-review", [
        "LAU art. 9 bis.1", "LAU art. 20.5", "LAU art. 20.6", "LAU disposición transitoria octava", "RDL 29/2026 disposición final sexta",
        "LAU art. 11 (redacción anterior)", "LAU art. 20.5 (redacción anterior)", "LAU disposición adicional undécima",
    ].join("; "));
    const lau = "https://www.boe.es/buscar/act.php?id=BOE-A-1994-26003";
    const links = await page.locator(".cr-source").evaluateAll(all => all.map(a => a.getAttribute("href")));
    expect(links).toEqual([
        `${lau}#a9-2`, `${lau}#a20`, `${lau}#dt-2`, "https://www.boe.es/buscar/act.php?id=BOE-A-2026-20823#df-6",
        `${lau}&p=20230525&tn=1#a11`, `${lau}#da`,
    ]);
    // Paragraphs that don't exist in that wording stay as plain text.
    await expect(page.locator(".cr-citation")).toHaveText(["LAU art. 20.6", "LAU art. 20.5 (redacción anterior)"]);
});

test("English on the Spanish site retains BOE links, copy feedback and all changes when printing", async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem("euda-theme", "dark");
        Object.defineProperty(navigator, "clipboard", { value: {
            writeText: async (text: string) => { document.body.dataset.copied = text; },
        } });
    });
    await showReport(page, "/en/contract-review", "Article 36 of the LAU");
    await expect(page.locator(".cr-source")).toHaveAttribute("href", /boe\.es.*#a36$/);
    await page.getByRole("link", { name: "2 suggested changes" }).click();
    await expect(page.locator("#review-changes")).toBeFocused();
    await page.getByRole("button", { name: "Copy suggested wording" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-copied", "First replacement.");
    await expect(page.locator(".cr-edits [role=status]")).toHaveText("Copied to clipboard.");
    await expect(page.getByText("Second replacement.")).toBeHidden();
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".cr-edits")).toBeHidden();
    await expect(page.getByText("Second replacement.")).toBeVisible();
    await expect(page.locator(".cr-print-edits").getByText("First replacement.")).toBeVisible();
    await expect(page.locator(".cr-report")).toHaveCSS("color", "rgb(8, 27, 54)");
    expect(await page.locator(".cr-source").evaluate(link => getComputedStyle(link, "::after").content)).toContain("#a36");
});

test("England links to individual sections and schedule paragraphs on a small screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 650 });
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await showReport(page, "http://uk.localhost:3001/contract-review", "Housing Act 2004, s.213(3); Tenant Fees Act 2019, Sch. 1 para 2");
    await expect(page.locator(".cr-edition-note, .cr-edition")).toHaveCount(0);
    const links = page.locator(".cr-sources").getByRole("link");
    await expect(links).toHaveCount(2);
    await expect(links.first()).toHaveAttribute("href", "https://www.legislation.gov.uk/ukpga/2004/34/section/213#section-213-3");
    await expect(links.last()).toHaveAttribute("href", "https://www.legislation.gov.uk/ukpga/2019/4/schedule/1#schedule-1-paragraph-2");
    await page.getByRole("button", { name: "Copy suggested wording" }).click();
    await expect(page.locator(".cr-edits [role=status]")).toContainText("copy it manually");
});

test("finishing the report preserves email focus and shows confirmation where the user lands", async ({ page }) => {
    const { finish, signups, dialog } = await startReview(page);
    const email = dialog.getByLabel("Email");
    await email.fill("tenant@example.org");
    finish();
    await expect(dialog.getByText("Your report is ready")).toBeVisible();
    await expect(email).toBeFocused();
    await expect(dialog.getByRole("button", { name: /View my report/ })).toBeVisible();
    await dialog.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(page.locator(".cr-report")).toBeFocused();
    await expect(page.getByText("You're on the list!")).toBeInViewport();
    await expect(page.locator(".cr-invite")).toHaveCount(0);
    expect(signups).toHaveLength(1);
});
