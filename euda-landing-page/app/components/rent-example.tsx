"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { HouseMark } from "./wordmark";

function Coin({ x, y, tilt, gold = false }: { x: number; y: number; tilt: number; gold?: boolean }) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <g className="eu-coin">
                <g transform={`rotate(${tilt})`}>
                    <circle cy="3" r="23" fill={gold ? "#ed9e3a" : "#059976"} stroke="var(--pine)" strokeWidth="2" />
                    <circle r="23" fill={gold ? "#ffde83" : "var(--mint)"} stroke="var(--pine)" strokeWidth="2" />
                    <circle r="18" stroke="var(--pine)" strokeOpacity=".24" />
                    <g transform="scale(.64) translate(-18 -18)" fill="var(--pine)">
                        <HouseMark />
                    </g>
                </g>
            </g>
        </g>
    );
}

/** The coins are decorative. Keep the final artwork visible without JS or motion. */
export function RentPot({ replayLabel }: { replayLabel: string }) {
    const jar = useRef<SVGSVGElement>(null);
    const [play, setPlay] = useState(0);

    useEffect(() => {
        if (!jar.current || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.intersectionRatio < 0.4) return;
            setPlay(1);
            observer.disconnect();
        }, { threshold: 0.4 });
        observer.observe(jar.current);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="eu-jar">
            <svg ref={jar} viewBox="0 0 220 222" fill="none" aria-hidden="true">
                <ellipse cx="110" cy="205" rx="82" ry="9" fill="#021e1b" />
                <path d="M56 77v12q0 5-7 11t-7 18v59q0 26 26 26h84q26 0 26-26v-59q0-12-7-18t-7-11V77Z"
                    fill="#10594c" stroke="#9ef7d5" strokeWidth="4" />
                <g key={play} className={play ? "eu-filling" : undefined}>
                    <Coin x={69} y={172} tilt={-24} />
                    <Coin x={149} y={171} tilt={20} />
                    <Coin x={109} y={176} tilt={6} gold />
                    <Coin x={132} y={136} tilt={17} />
                    <Coin x={85} y={132} tilt={-13} gold />
                    <Coin x={108} y={98} tilt={-4} />
                    <Coin x={124} y={32} tilt={16} gold />
                    <path className="eu-glints" fill="#d3ffed" d="M50 15q1 16 15 18-14 2-15 18-2-16-16-18 14-2 16-18ZM180 34q1 10 10 12-9 1-10 12-2-11-11-12 9-2 11-12ZM20 94q1 10 10 12-9 1-10 12-2-11-11-12 9-2 11-12Z" />
                </g>
                <rect x="48" y="65" width="124" height="15" rx="7.5" fill="#42b99d" stroke="#c6ffeb" strokeWidth="4" />
                <path d="M59 72h29m-34 60v-13q0-6 7-12m-7 34v6" stroke="white" strokeWidth="5" strokeLinecap="round" opacity=".8" />
            </svg>
            <button type="button" onClick={() => setPlay(n => n + 1)} aria-label={replayLabel}>
                <RotateCcw aria-hidden="true" size={18} />
            </button>
        </div>
    );
}
