import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "../../components/legal-page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: "legal" });
    return {
        title: `${t("privacy.title")} — Euda`,
        description: t("privacy.intro"),
        robots: { index: false, follow: true },
    };
}

export default function Page() {
    return <LegalPage page="privacy" />;
}
