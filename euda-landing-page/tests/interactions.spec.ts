import { expect, test, type Page } from "@playwright/test";
import axeCore from "axe-core";

// Injected by addScriptTag and used only inside page.evaluate.
declare const axe: typeof axeCore;

async function checkPage(page: Page) {
    await page.evaluate(() => document.fonts.ready);
    await page.addScriptTag({ content: axeCore.source });
    const violations = await page.evaluate(async () =>
        (await axe.run()).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(n => n.target) }))
    );
    expect(violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const theme of ["light", "dark"]) {
    test(`Tools has a single keyboard outline and clear pointer feedback in ${theme} mode`, async ({ page }) => {
        await page.addInitScript(value => localStorage.setItem("euda-theme", value), theme);
        await page.goto("/en");
        const trigger = page.getByRole("button", { name: "Tools", exact: true });
        await expect(trigger).toHaveCSS("cursor", "pointer");
        await trigger.press("Enter");
        const items = page.getByRole("menuitem");
        await expect(items).toHaveCount(2);
        await expect(items.first()).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(items.last()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        await expect(trigger).toHaveCSS("outline-style", "solid");
        await expect(trigger).toHaveCSS("outline-width", "2px");
        await expect(trigger).toHaveCSS("box-shadow", "none");
        await trigger.click();
        await expect(trigger).not.toHaveCSS("outline-style", "solid");
        for (const item of [items.first(), items.last()]) {
            await item.hover();
            await expect(item).toHaveCSS("cursor", "pointer");
            await expect(item.locator(".eu-tool-arrow")).toHaveCSS("opacity", "1");
            await expect(item).toHaveAttribute("data-highlighted", "");
            await expect(item).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        }
        await checkPage(page);
    });
}

test("the desktop terrace crop has enough image height without upscaling", async ({ page }) => {
    await page.setViewportSize({ width: 1518, height: 900 });
    await page.goto("/en");
    const photo = page.locator(".eu-terrace img");
    await photo.scrollIntoViewIfNeeded();
    const { source, frame } = await photo.evaluate(async (img: HTMLImageElement) => {
        await img.decode();
        return { source: img.naturalHeight, frame: img.clientHeight };
    });
    expect(source).toBeGreaterThanOrEqual(frame);
});

// Serving a cached pre-redesign stylesheet leaves the new HTML readable but breaks both grids.
for (const path of ["/", "/en", "http://uk.localhost:3001/"]) {
    test(`the portrait and Rent Pot have the current layout on ${path}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: 1518, height: 900 });
        await page.goto(path);
        const portrait = page.locator(".eu-portrait");
        const steps = page.locator(".eu-steps");
        await expect(portrait).toHaveCSS("border-radius", "50%");
        await expect(portrait).toHaveCSS("background-color", "rgb(86, 245, 178)");
        await expect(page.locator(".eu-hero .eu-wrap")).toHaveCSS("display", "grid");
        await expect(page.locator(".eu-example")).toHaveCSS("background-color", "rgb(6, 47, 42)");
        await expect(page.locator(".eu-terrace")).toHaveCSS("position", "relative");
        await expect(steps).toHaveCSS("display", "grid");
        await expect(steps).toHaveCSS("grid-template-columns", /^[\d.]+px [\d.]+px$/);
        await page.setViewportSize({ width: 375, height: 812 });
        await expect(steps).toHaveCSS("grid-template-columns", /^[\d.]+px$/);
    });
}

test("reduced motion keeps the hero still and keyboard focus returns after the dialog", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en");
    await page.mouse.move(1100, 500);
    await expect(page.locator(".eu-payment")).toHaveCSS("translate", "none");
    await expect(page.locator(".eu-chart path[stroke]")).toHaveCSS("animation-name", "none");
    const trigger = page.locator(".eu-intro button");
    await trigger.press("Enter");
    await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
});

for (const { path, goal, payout, answer } of [
    { path: "/", goal: "100 €", payout: /Cuándo y cómo/, answer: /Aún estamos definiendo/ },
    { path: "/en", goal: "€100", payout: /When and how/, answer: /still working out/ },
    { path: "http://uk.localhost:3001/", goal: null, payout: /When and how/, answer: /still working out/ },
]) {
    test(`Rent Pot explains the estimate and access terms for ${path}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        if (path === "/") await page.setViewportSize({ width: 320, height: 680 });
        await page.goto(path);
        const preview = page.locator(".eu-pot");
        const example = page.locator(".eu-example");
        const note = page.locator("#amounts-note");
        await expect(page.locator(".eu-steps")).toContainText(/commission|comisión/);
        await expect(page.getByRole("slider")).toHaveCount(0);
        if (goal) {
            await expect(preview).toContainText(goal);
            await expect(example.locator("strong")).toHaveText(goal);
            await expect(example).toContainText(/12 (months|meses)/);
            await expect(note).toContainText(/estimate|estimación/);
            await expect(note).toContainText(/two renters|dos inquilinos/);
        } else {
            await expect(page.locator(".eu-payment")).toContainText("£");
            await expect(preview).toContainText("Cashback");
            await expect(preview).not.toContainText(/[£€]/);
            await expect(example).not.toContainText(/[£€]/);
        }
        await preview.getByRole("link").click();
        await expect(note).toBeInViewport();
        await expect(example.getByRole("button")).toHaveCount(0);
        await expect(example.locator(".eu-coin").first()).toHaveCSS("animation-name", "none");
        await page.getByRole("button", { name: payout }).press("Enter");
        await expect(page.getByText(answer)).toBeVisible();
        await checkPage(page);
    });
}

test("the Rent Pot fills on scroll and can be replayed by keyboard", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/en");
    const coin = page.locator(".eu-coin").first();
    await expect(coin).toHaveCSS("animation-name", "none");
    await page.locator(".eu-example").scrollIntoViewIfNeeded();
    await expect(coin).toHaveCSS("animation-name", "deposit");
    const first = await coin.evaluateHandle(element => element);
    await page.getByRole("button", { name: /Replay the Rent Pot/ }).press("Enter");
    await expect.poll(() => first.evaluate(element => element.isConnected)).toBe(false);
    await expect(coin).toHaveCSS("animation-name", "deposit");
});

test.describe("touch navigation", () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 812 }, contextOptions: { reducedMotion: "reduce" } });

    test("the drawer sends focus to the selected section", async ({ page }) => {
        await page.goto("/en");
        await page.getByRole("button", { name: "Menu", exact: true }).tap();
        await page.getByRole("dialog").getByRole("link", { name: "How it works" }).tap();
        await expect(page.locator("#how-it-works")).toBeFocused();
        await expect(page.getByRole("dialog")).toHaveCount(0);
    });

    test("a long filename stays readable and removable on narrow screens", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 680 });
        await page.goto("/en/contract-review");
        const name = "tenancy-agreement-" + "a".repeat(90) + ".pdf";
        await page.locator("input[type=file]").setInputFiles({
            name, mimeType: "application/pdf", buffer: Buffer.from("sample"),
        });
        const remove = page.getByRole("button", { name: new RegExp(name) });
        await expect(remove).toBeVisible();
        await checkPage(page);
        await remove.scrollIntoViewIfNeeded();
        await expect(remove).toBeInViewport({ ratio: 1 });
        await remove.tap();
        await expect(page.locator(".cr-dropzone")).toBeFocused();
    });

    for (const path of ["/", "/en", "/contract-review", "/en/contract-review", "/terms", "/en/privacy"]) {
        test(`mobile layout and accessibility for ${path}`, async ({ page }) => {
            await page.goto(path);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await checkPage(page);
        });
    }

    // Only check a linked local calculator, never depend on the public deployment.
    if (process.env.TAX_CALCULATOR_URL) {
        test("the UK pie chart keeps a distinct colour for every category in both themes", async ({ page }) => {
            await page.goto("http://uk.localhost:3001/tax-calculator/uk");
            await page.getByText("Pie Chart", { exact: true }).tap();
            for (const theme of ["light", "dark"]) {
                if (theme === "dark") await page.locator(".eu-footer button").tap();
                await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
                const dots = await page.locator(".tc-dot").evaluateAll(items =>
                    items.map(item => getComputedStyle(item).backgroundColor)
                );
                const ring = await page.locator(".tc-ring").evaluate(el => getComputedStyle(el).backgroundImage);
                expect(dots.length).toBeGreaterThan(1);
                expect(new Set(dots).size).toBe(dots.length);
                for (const colour of dots) expect(ring).toContain(colour);
                await checkPage(page);
            }
        });

        test("the calculator language menu exposes the current language", async ({ page }) => {
            await page.setViewportSize({ width: 1366, height: 850 });
            await page.goto("/tax-calculator/spain");
            await page.getByRole("button", { name: /Language/ }).tap();
            await expect(page.getByRole("menuitem", { name: "English" })).toHaveAttribute("aria-current", "true");
            await checkPage(page);
        });

        test("UK calculator keeps the UK navigation and currency", async ({ page }) => {
            await page.goto("/tax-calculator/uk");
            await page.getByRole("spinbutton").fill("40000");
            await expect(page.locator(".tc-summary__figure")).toContainText("£");
            await checkPage(page);
            await page.getByRole("button", { name: "Menu", exact: true }).tap();
            await expect(page.getByRole("dialog").locator("[lang=es]")).toHaveCount(0);
        });


        test("switching calculator language preserves the input and closes the drawer", async ({ page }) => {
            await page.goto("/tax-calculator/spain");
            const amount = page.getByRole("spinbutton");
            await amount.fill("35000");
            await expect(page.getByRole("dialog")).toHaveCount(0);
            await page.getByRole("button", { name: "Menu", exact: true }).tap();
            await page.getByRole("dialog").getByRole("button", { name: "Español" }).tap();
            await expect(page.getByRole("dialog")).toHaveCount(0);
            await expect(page.locator("html")).toHaveAttribute("lang", "es");
            await expect(amount).toHaveValue("35000");
            await checkPage(page);
        });
    }
});

for (const base of ["http://localhost:3001", "http://localhost:3001/en", "http://uk.localhost:3001"]) {
    test(`legal pages and contact links for ${base}`, async ({ page }) => {
        await page.goto(`${base}/terms`);
        const main = page.getByRole("main");
        await expect(main.locator("time")).toHaveAttribute("datetime", "2026-12-15");
        await expect(main).not.toContainText(/draft|borrador|\[.+?\]/i);
        await expect(main.locator('a[href="mailto:hello@euda.dev"]').first()).toBeVisible();
        await main.locator('a[href$="/privacy"]').first().click();
        await expect(page).toHaveURL(`${base}/privacy`);
        await expect(main).not.toContainText(/draft|borrador|\[.+?\]/i);
        await expect(main).toContainText("Anthropic");
        await expect(main).toContainText("Vercel");
        await expect(main.locator('a[href="mailto:hello@euda.dev"]').first()).toBeVisible();
        await expect(main.locator('a[href^="https://ico.org.uk/"]')).toBeVisible();
        await expect(main.locator('a[href^="https://sedeaepd.gob.es/"]')).toBeVisible();
        await checkPage(page);
    });
}
