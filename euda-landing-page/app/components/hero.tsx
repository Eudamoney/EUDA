"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Move the two foreground cards at different depths without re-rendering the hero. */
export function Hero({ children }: { children: ReactNode }) {
    const ref = useRef<HTMLElement>(null);

    useEffect(() => {
        const hero = ref.current;
        if (!hero) return;
        const motion = window.matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) and (min-width: 801px)");
        let frame = 0;

        const move = ({ clientX, clientY, pointerType }: PointerEvent) => {
            if (pointerType === "touch") return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const { top, width, height } = hero.getBoundingClientRect();
                hero.style.setProperty("--pan-x", (clientX / width - 0.5).toFixed(3));
                hero.style.setProperty("--pan-y", ((clientY - top) / height - 0.5).toFixed(3));
            });
        };

        const reset = () => {
            cancelAnimationFrame(frame);
            hero.style.removeProperty("--pan-x");
            hero.style.removeProperty("--pan-y");
        };

        const sync = () => {
            if (motion.matches) {
                hero.addEventListener("pointermove", move);
                hero.addEventListener("pointerleave", reset);
            } else {
                stop();
            }
        };

        const stop = () => {
            hero.removeEventListener("pointermove", move);
            hero.removeEventListener("pointerleave", reset);
            reset();
        };

        sync();
        motion.addEventListener("change", sync);
        return () => {
            motion.removeEventListener("change", sync);
            stop();
        };
    }, []);

    return (
        <section ref={ref} className="eu-hero" aria-labelledby="headline">
            {children}
        </section>
    );
}
