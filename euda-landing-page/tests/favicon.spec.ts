import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The calculator is a separate build, so check the icons its HTML actually links to.
for (const [market, origin, country] of [
    ["UK", "http://uk.localhost:3001", "uk"],
    ["Spain", "http://localhost:3001", "spain"],
]) {
    test(`${market} pages serve the same Euda mark for SVG, PNG and legacy tabs`, async ({ page, request }) => {
        const pages = ["/", "/contract-review"];
        if (process.env.TAX_CALCULATOR_URL) pages.push(`/tax-calculator/${country}`);

        for (const path of pages) {
            await page.goto(origin + path);
            const svg = page.locator('link[rel="icon"][type="image/svg+xml"]');
            const png = page.locator('link[rel="icon"][type="image/png"]');
            await expect(svg).toHaveCount(1);
            await expect(png).toHaveCount(1);
            for (const [link, ext] of [[svg, "svg"], [png, "png"]] as const) {
                const url = await link.evaluate((node: HTMLLinkElement) => node.href);
                const icon = await request.get(url);
                expect(icon.ok()).toBe(true);
                expect(await icon.body()).toEqual(readFileSync(`public/favicon.${ext}`));
            }
            await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", (await png.getAttribute("href"))!);
        }
        const ico = await request.get(origin + "/favicon.ico");
        expect(ico.ok()).toBe(true);
        expect(await ico.body()).toEqual(readFileSync("public/favicon.ico"));
    });
}
