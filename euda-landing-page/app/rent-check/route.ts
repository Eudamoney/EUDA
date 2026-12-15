import { marketForHost } from "../../i18n/markets";
import checker from "./checker.json";

// Serve the encrypted, self-contained pilot outside the analytics layout.
// The browser unlocks it locally. There is no endpoint for the key or bank file.
export function GET(request: Request) {
    if (marketForHost(request.headers.get("host")).id !== "es") {
        return new Response(null, { status: 404 });
    }

    return new Response(checker.html, {
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": "frame-ancestors 'none'",
            "X-Frame-Options": "DENY",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
    });
}
