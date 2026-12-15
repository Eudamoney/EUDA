"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { useMarket } from "./market-context";

export function RentExample({ monthly, labels }: {
    monthly: number;
    labels: { title: string; monthly: string; halfYear: string; year: string };
}) {
    const [amount, setAmount] = useState(monthly);
    const locale = useLocale();
    const market = useMarket();
    const money = new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-GB", {
        style: "currency", currency: market.currency, maximumFractionDigits: 0,
    });
    const limit = 50;

    return (
        <div className="eu-example">
            <h3>{labels.title}</h3>
            <label htmlFor="monthly-saving">
                {labels.monthly}
                <strong aria-hidden="true">{money.format(amount)}</strong>
            </label>
            <input id="monthly-saving" type="range" min="0" max={limit} value={amount}
                aria-valuetext={money.format(amount)}
                onChange={event => setAmount(event.currentTarget.valueAsNumber)}
                style={{ backgroundSize: `${amount / limit * 100}% 6px, 100% 6px` }}
            />
            <div className="eu-limits" aria-hidden="true">
                <span>{money.format(0)}</span>
                <span>{money.format(limit)}</span>
            </div>
            <dl aria-live="polite" aria-atomic="true">
                <div>
                    <dt>{labels.halfYear}</dt>
                    <dd>{money.format(amount * 6)}</dd>
                </div>
                <div>
                    <dt>{labels.year}</dt>
                    <dd>{money.format(amount * 12)}</dd>
                </div>
            </dl>
        </div>
    );
}
