"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
    const t = useTranslations("nav");

    function toggle() {
        const { dataset } = document.documentElement;
        dataset.theme = dataset.theme === "dark" ? "light" : "dark";
        try {
            localStorage.setItem("euda-theme", dataset.theme);
        } catch {
            // The theme still works for this visit when storage is disabled.
        }
    }

    return (
        <Button type="button" className="size-11 rounded-full" variant="outline" onClick={toggle}>
            <Moon className="dark:hidden" aria-hidden="true" />
            <Sun className="hidden dark:block" aria-hidden="true" />
            <span className="sr-only"><span className="dark:hidden">{t("themeToDark")}</span>
                <span className="hidden dark:inline">{t("themeToLight")}</span></span>
        </Button>
    );
}
