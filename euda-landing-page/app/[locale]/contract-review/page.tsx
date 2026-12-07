import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { marketForHost } from "@/i18n/markets";
import { ContractReview } from "../../components/contract-review";

// Spain only for now: the review checks Spanish law. The UK version needs its own law set first.
async function isSpain() {
    return marketForHost((await headers()).get("host")).id === "es";
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "review" });
    return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function Page() {
    if (!(await isSpain())) notFound();
    return <ContractReview />;
}
