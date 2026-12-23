import { expect, test } from "@playwright/test";
import axeCore from "axe-core";

declare const axe: typeof axeCore;

const UK = "http://uk.localhost:3001";
const ukPost = "/blog/how-much-can-my-landlord-increase-my-rent-london";
const esPost = "/blog/cuanto-me-pueden-subir-el-alquiler-madrid-2027";
const enPost = "/en/blog/how-much-can-my-landlord-raise-my-rent-madrid-2027";

for (const url of ["/blog", esPost, enPost, UK + "/blog", UK + ukPost]) {
    for (const width of [375, 1366]) {
        test(`${url} is accessible and fits at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 850 });
            await page.goto(url);
            await expect(page.locator("h1")).toHaveCount(1);
            await page.addScriptTag({ content: axeCore.source });
            const violations = await page.evaluate(async () =>
                (await axe.run()).violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })));
            expect(violations).toEqual([]);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        });
    }
}

test("each market only serves its own articles", async ({ page }) => {
    expect((await page.goto(ukPost))!.status()).toBe(404);
    expect((await page.goto(UK + esPost))!.status()).toBe(404);
    await page.goto(UK + "/");
    await page.locator("footer").getByRole("link", { name: "Blog" }).click();
    await page.locator(`.eu-posts a[href="${ukPost}"]`).first().click();
    await expect(page).toHaveURL(UK + ukPost);
    await expect(page.locator(".eu-byline time")).toHaveText(/^Updated \d{1,2} [A-Z][a-z]+ \d{4}$/);
});

test("articles carry their own canonical, translations and FAQ data", async ({ page }) => {
    await page.goto(esPost);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.eudamoney.com" + esPost);
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", "https://www.eudamoney.com" + enPost);
    const graph = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!)["@graph"];
    const faq = graph.find((node: { "@type": string }) => node["@type"] === "FAQPage");
    expect(faq.mainEntity).toHaveLength(5);
    expect(faq.mainEntity.every((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text.length > 40)).toBe(true);
    await page.getByRole("button", { name: /Idioma/ }).click();
    await page.getByRole("menuitem", { name: "English" }).click();
    await expect(page).toHaveURL(enPost);
});

test("search files belong to the requested market", async ({ request }) => {
    const read = async (path: string, host: string) => {
        const response = await request.get(path, { headers: { host } });
        expect(response.status()).toBe(200);
        return response.text();
    };
    for (const [host, domain, own, other] of [
        ["www.eudamoney.co.uk", "https://www.eudamoney.co.uk", ukPost, esPost],
        ["www.eudamoney.com", "https://www.eudamoney.com", esPost, ukPost],
    ]) {
        for (const file of ["/sitemap.xml", "/llms.txt", "/rss.xml"]) {
            const text = await read(file, host);
            expect(text).toContain(domain + own);
            expect(text).not.toContain(other);
        }
        expect(await read("/robots.txt", host)).toContain(`Sitemap: ${domain}/sitemap.xml`);
    }
    expect(await read("/robots.txt", "euda-git-x.vercel.app")).toContain("Disallow: /\n");
});
