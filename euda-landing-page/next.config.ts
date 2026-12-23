import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
    // Both markets received the previous build's CSS alongside new HTML.
    // Recompile production assets from source. Keep the local dev cache.
    experimental: { turbopackFileSystemCacheForBuild: false },
    // The contract review reads the Spanish law files at runtime: ship them with that route.
    outputFileTracingIncludes: {
        '/api/contract-review': ['./legal/es/**/*', './legal/uk/**/*'],
        // Blog articles are read at runtime too, by the blog pages, sitemap, feed and llms.txt.
        '/**': ['./content/blog/**/*'],
    },
    async rewrites() {
        const taxCalcUrl = process.env.TAX_CALCULATOR_URL || 'https://euda-5gdk.vercel.app';
        return [
            // The tax calculator is its own app; one deployment serves every country.
            {
                source: '/tax-calculator/:country(spain|uk)',
                destination: `${taxCalcUrl}/tax-calculator/:country`,
            },
            {
                source: '/tax-calculator/:path*',
                destination: `${taxCalcUrl}/tax-calculator/:path*`,
            },
        ];
    },
};

export default withNextIntl(nextConfig);
