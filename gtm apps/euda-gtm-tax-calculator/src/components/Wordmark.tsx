import type { SVGProps } from 'react';

/**
 * The EUDA wordmark drawn inline (same as the landing page's), so it follows the theme's text colours:
 * "Eu" in the primary text colour, "da" in the tertiary. Other props (the header and footer logo class,
 * aria-hidden) pass through to the <svg>.
 */
export function Wordmark({ title, ...props }: { title?: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 94 42" width="94" height="42" role={title ? 'img' : undefined} aria-label={title} {...props}>
      <text x="0" y="35" fontFamily="'DM Serif Display', serif" fontStyle="italic" fontSize="42" letterSpacing="-0.84">
        <tspan fill="var(--content-primary)">Eu</tspan>
        <tspan fill="var(--content-tertiary)">da</tspan>
      </text>
    </svg>
  );
}
