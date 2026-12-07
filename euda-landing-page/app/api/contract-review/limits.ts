import { createHash } from "node:crypto";
import { BlobNotFoundError, get, put } from "@vercel/blob";

/**
 * Daily limits for the contract review, so the public tool can't run up the AI bill:
 * up to 20 reviews per visitor (by a hash of their IP address, never the address itself) and a cap for the
 * whole site. Counts live in the project's Blob store under ratelimit/contract-review/<day>/ and simply
 * stop mattering the next day. A "visitor" is a network, so an office or a household shares one count:
 * keep it generous. Tune with CONTRACT_REVIEW_PER_VISITOR and CONTRACT_REVIEW_PER_DAY.
 * Two requests landing in the same instant can both pass; that's fine for a cost guard.
 */
const PER_VISITOR = Number(process.env.CONTRACT_REVIEW_PER_VISITOR ?? 20);
const PER_DAY = Number(process.env.CONTRACT_REVIEW_PER_DAY ?? 200);

async function readCount(pathname: string): Promise<number> {
    try {
        const file = await get(pathname, { access: "private", useCache: false });
        if (!file || file.statusCode !== 200) return 0;
        return Number(await new Response(file.stream).text()) || 0;
    } catch (error) {
        if (error instanceof BlobNotFoundError) return 0;
        throw error;
    }
}

async function writeCount(pathname: string, count: number) {
    await put(pathname, String(count), {
        access: "private",
        contentType: "text/plain",
        addRandomSuffix: false,
        allowOverwrite: true,
    });
}

export type LimitResult = { ok: true; commit: () => Promise<void> } | { ok: false; reason: "visitor" | "site" };

/** Checks both limits. Call commit() only once a review has actually been produced. */
export async function checkLimits(ip: string): Promise<LimitResult> {
    const day = new Date().toISOString().slice(0, 10);
    const visitor = createHash("sha256").update(`${process.env.BLOB_READ_WRITE_TOKEN ?? ""}:${ip}`).digest("hex").slice(0, 32);
    const visitorPath = `ratelimit/contract-review/${day}/${visitor}.txt`;
    const sitePath = `ratelimit/contract-review/${day}/_site.txt`;

    const [mine, all] = await Promise.all([readCount(visitorPath), readCount(sitePath)]);
    if (all >= PER_DAY) return { ok: false, reason: "site" };
    if (mine >= PER_VISITOR) return { ok: false, reason: "visitor" };

    return {
        ok: true,
        commit: async () => {
            await Promise.all([writeCount(visitorPath, mine + 1), writeCount(sitePath, all + 1)]);
        },
    };
}
