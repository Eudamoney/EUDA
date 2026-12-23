import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Marked } from "marked";
import { localePath, type Locale, type Market } from "@/i18n/markets";

/**
 * The blog. Articles are Markdown files in content/blog/<market>/<language>/<slug>.md, written with
 * the euda-blog skill and approved by merging the pull request. Each market has its own articles.
 * Only a true translation shares a `translationKey`, which links the pair with hreflang.
 */
export type Post = {
    slug: string;
    locale: Locale;
    title: string;
    description: string;
    published: string;
    updated: string;
    /** The tool the article sends readers to. */
    tool: "contract" | "tax";
    translationKey?: string;
    /** Only set when a named person really has reviewed the article. */
    reviewedBy?: string;
    body: string;
};

const ROOT = path.join(process.cwd(), "content", "blog");
const SLUG = /^[a-z0-9-]+$/;

function parse(source: string, slug: string, locale: Locale): Post {
    const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
    if (!match) throw new Error(`${slug}: missing front matter`);
    const meta: Record<string, string> = {};
    for (const line of match[1].split("\n")) {
        const at = line.indexOf(":");
        if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
    for (const key of ["title", "description", "published", "tool"]) {
        if (!meta[key]) throw new Error(`${slug}: missing ${key}`);
    }
    return {
        slug, locale,
        title: meta.title,
        description: meta.description,
        published: meta.published,
        updated: meta.updated || meta.published,
        tool: meta.tool === "tax" ? "tax" : "contract",
        translationKey: meta.translationKey,
        reviewedBy: meta.reviewedBy,
        body: match[2].trim(),
    };
}

/** Newest first. */
export async function getPosts(market: Market, locale: Locale): Promise<Post[]> {
    const dir = path.join(ROOT, market.id, locale);
    const files = await readdir(dir).catch(() => [] as string[]);
    const posts = await Promise.all(files
        .filter((file) => file.endsWith(".md"))
        .map(async (file) => parse(await readFile(path.join(dir, file), "utf8"), file.slice(0, -3), locale)));
    return posts.sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
}

export async function getAllPosts(market: Market): Promise<Post[]> {
    return (await Promise.all(market.locales.map((locale) => getPosts(market, locale)))).flat();
}

export async function getPost(market: Market, locale: Locale, slug: string): Promise<Post | undefined> {
    if (!SLUG.test(slug)) return;
    return (await getPosts(market, locale)).find((post) => post.slug === slug);
}

/** The same article in the market's other languages, itself included. */
export async function getTranslations(market: Market, post: Post): Promise<Post[]> {
    if (!post.translationKey) return [post];
    return (await getAllPosts(market)).filter((other) => other.translationKey === post.translationKey);
}

export const siteUrl = (market: Market) => `https://www.${market.domain}`;
export const postPath = (market: Market, post: Post) => localePath(market, post.locale, `/blog/${post.slug}`);
export const postUrl = (market: Market, post: Post) => siteUrl(market) + postPath(market, post);

const plain = (markdown: string) => markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();

const headingId = (text: string) => plain(text).toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Articles come from this repository, never from visitors, so their HTML is trusted. */
export function renderPost(post: Post): string {
    const marked = new Marked({
        renderer: {
            heading({ tokens, depth, text }) {
                return `<h${depth} id="${headingId(text)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
            },
        },
    });
    return (marked.parse(post.body, { async: false }) as string)
        // Wide tables scroll on their own, by keyboard too, instead of widening the page.
        .replace(/<table>/g, '<div class="eu-table" tabindex="0"><table>')
        .replace(/<\/table>/g, "</table></div>");
}

/** The questions (###) under the FAQ heading (## … FAQ / Preguntas frecuentes). */
export function getFaq(post: Post): { question: string; answer: string }[] {
    const section = /^## (?:FAQ|Preguntas frecuentes)[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(post.body)?.[1] ?? "";
    return section.split(/^### /m).slice(1).map((entry) => {
        const [question, ...answer] = entry.split("\n");
        return { question: plain(question), answer: plain(answer.join("\n")) };
    });
}

/** Day before month in English too, for both markets: 23 December 2026. */
export const formatDate = (date: string, locale: Locale) =>
    new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
