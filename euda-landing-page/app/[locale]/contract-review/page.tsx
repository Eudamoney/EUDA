import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { marketForHost } from "@/i18n/markets";
import { ContractReview } from "../../components/contract-review";

// Each market checks its own law (legal/es, legal/uk); a market without a law set has no review page.
async function hasReview() {
    return marketForHost((await headers()).get("host")).contractReview;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "review" });
    const market = marketForHost((await headers()).get("host")).id;
    const key = (k: "metaTitle" | "metaDescription") => (t.has(`${market}.${k}`) ? t(`${market}.${k}`) : t(k));
    return { title: key("metaTitle"), description: key("metaDescription") };
}

export default async function Page() {
    if (!(await hasReview())) notFound();
    const { review, nav, waitlist } = await getMessages();
    return (
        <NextIntlClientProvider messages={{ review, nav, waitlist }}>
            <ContractReview />
        </NextIntlClientProvider>
    );
}
