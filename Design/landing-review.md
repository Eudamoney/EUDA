# Euda landing page review

The page has two jobs before launch. A renter should understand how money gets into their Rent Pot and know what joining the waitlist means. Someone who needs help today should also be able to find the contract checker and tax calculator.

## What changed

| What the original page showed | Design decision |
|---|---|
| A building filled the first screen. The product looked like a property search service at a glance. | Lead with a renter checking a phone. Keep the building alongside the section on finding a future home. |
| A rent payment, a balance and a monthly saving appeared together. The relationship between the figures was unclear. | Explain that the savings come from switching bills. Start the slider at 18 per month, which gives the same 108 shown in the preview after six months. Keep the example disclosure by the totals. |
| The available contract checker sat inside a list of future benefits. | Give the checker a dedicated action below the benefits. The header still offers both tools, including in the mobile menu. |
| The photograph set the colours on the homepage while the tools relied on interface colours. | Carry the same pine, mint, typography and button treatments through the site. Keep financial figures and labels as localised text. |

## What informed the design

- [Wise](https://wise.com/gb/) puts a working transfer example near the account pitch. Euda borrows that immediacy with one adjustable figure and two totals. Visitors can try it without entering personal information.
- [Stripe](https://stripe.com/gb) pairs product explanations with concrete interface examples. The Euda preview shows a completed rent payment and a separate savings balance. The check and the chart draw attention to those two events.
- [Revolut](https://www.revolut.com/) gives the first screen a short headline and one main action. Euda keeps the launch location visible and makes the waitlist the primary action in both languages.

## Visual guidance

| Role | Colour | Where to use it |
|---|---|---|
| Pine | `#062F2A` | Headlines, dark buttons and the Rent Pot example |
| Mint | `#56F5B2` | Primary actions, the underline, selected steps and the portrait background |
| Teal | `#006257` | Links and secondary emphasis on light surfaces |
| Paper | `#FCFDF9` | Light landing page background |

Use the existing house mark and DM Sans. Reserve the heaviest weight for the short headline. Let the underline and three strokes by the portrait carry the playful details. On small screens, keep both actions above the portrait and keep the payment overlay clear of the face and phone. Respect reduced motion throughout.

The shared colours live in [shared.css](../euda-landing-page/app/shared.css). The [landing page styles](../euda-landing-page/app/globals.css) control the artwork and responsive layout.

## Photography

The [hero portrait](../euda-landing-page/public/euda-renter-hero.webp) uses the supplied 1024 × 1024 photograph. Its 105 KB WebP loads with the page. A filter lets the mint circle show through the studio background.

The [building](../euda-landing-page/public/terraces.webp) loads on demand at its original 1774 × 887 resolution. Its frame crops the sides of the 2:1 photograph. Sizing a download to the frame’s width alone would leave too little height for a sharp crop.
