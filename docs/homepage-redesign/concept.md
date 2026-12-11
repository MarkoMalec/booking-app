# Sloth — a day finding its rhythm

## Scope
Redesign the public homepage only, beginning after the existing hero and tempo marquee. Their files, wrapper markup, styles, behavior and spacing are frozen. Keep the header and all global infrastructure unchanged. Do not explore or change the admin application. Existing unrelated working-tree changes belong to the user.

## Concept
Sloth gives every appointment its place, so people can give their attention to the person in front of them. The page makes this tangible: scattered booking requests settle into a composed schedule, then the visitor tries the small decisions that make a booking possible.

## Art direction and typography
Continue the hero's warm, editorial, approachable register. Inherit Poppins, cream #f7eee2, forest #183126 and orange #d86f3d. Use sage for a second appointment category, warm white for working UI, and solid cream/forest fields for pacing. Darker orange is available for small text contrast. No new fonts, photography, dashboard screenshots, ambient loops or effects libraries.

Define all new tokens inside a homepage CSS module before component markup. Display 44–100px, section headings 36–76px, body 16–20px, readable 13–14px UI, tracked 11–12px editorial labels. Tight display tracking with normal paragraph tracking; italic orange words echo the existing hero. Spacing follows an 8px rhythm with fluid 24–88px gutters. The layout moves between a full-width stage, an inset interactive product demonstration, a ruled editorial index, a quiet pricing table and a broad closing composition.

## Narrative
1. After the marquee: “Dan sjedne na svoje mjesto.” The moving words above become appointments below. This is a direct explanation of the promise, not a second hero.
2. Signature: “Od poruke do mirnog rasporeda.” Requests become structured service/time blocks. Calendar, availability and confirmations tell the story themselves.
3. Client perspective: “Njihov termin. Tri mala koraka.” A working, explicitly labeled illustrative demo: choose business/service, choose an available time, confirm. No real appointment or personal data is submitted.
4. Business perspective: “Vaš posao ima svoj ritam.” Editorial service-business index and expandable operational details: people, services, clients, locations, notifications and waiting list. Communicate credible capabilities without invented testimonials or usage statistics.
5. Plans: “Malo danas. Više kad zatreba.” Real plan prices and limits imported from the existing shared catalog. Show the demo restrictions clearly; use existing registration route.
6. Practical questions: setup, existing website, staff/locations, demo limitations. Native details elements with keyboard access.
7. Closing: “Vi radite svoje. Sloth čuva vrijeme.” Confident forest/cream typography, orange invitation and integrated wordmark. Registration and in-page demo/plan destinations.

## Motion plan
| Sequence | What / why | Trigger and timing | Pin / scrub | Mobile | Reduced motion |
| --- | --- | --- | --- | --- | --- |
| A day finds its place | Six message slips straighten and travel into service/time positions; calendar rules, service labels and a confirmation resolve. The same objects persist, showing requests becoming organized work. | Section reaches below fixed navigation. First 15% establishes requests; 15–72% assembly with overlapping 0.06 offsets; 72–90% confirmation; last 10% reading beat. Native scroll controls reversal. | One GSAP timeline, ScrollTrigger scrub 0.55, approximately 1.25 viewport scroll. Pin only desktop with enough height. Progress rule and skip-to-demo link. | Compact single-column agenda with smaller initial offsets; short unpinned scrub across viewport. All appointment content remains present. | Final organized agenda, static explanatory caption; no pin, no transforms. |
| Booking demo | Current service and available options update; confirming places a labeled appointment in a receipt. Purpose is product comprehension. | User click, keyboard or touch. Small panel entrance 0.32s power2.out; confirmation mark settles in 0.45s. | No pin or scroll scrub. GSAP context scoped to panel, cleaned up on state change. | Full-width controls, minimum 44px targets; same complete journey. | Immediate state changes, visible confirmation and live announcement. |
| Capability index | A selected operational detail expands and its icon changes. | User-triggered native details. CSS icon rotation only, 0.18s. | None. | Stacked, text always readable. | Instant change. |
| Closing invitation | A short orange underline draws under “vrijeme” as the invitation enters view. | Once at top 80%, 0.8s power3.out. | Scroll-triggered, no pin or scrub. | Same small underline. | Underline already complete. |

Everything else is typographically composed and immediately readable. No generic per-element reveal pass. No global smooth-scroll system, cursor changes, preloader or page transition, since these would alter the frozen experience. GSAP matchMedia/useGSAP provide local lifecycle cleanup; layout reads only at init/refresh, no React updates during scroll.

## Concept challenge
The chaos-to-order territory is familiar, so craft must come from Sloth's specific appointment vocabulary, warm typographic voice and continuity of individual message slips into calendar bookings. Avoid anonymous floating dashboards. The scene remains legible as a static agenda; the client demo is useful without animation. One signature sequence is sufficient. Trust comes from demonstrating actual capabilities and transparent plan limits, not fabricated social proof.

## Verification
Inspect rendered desktop/mobile states and motion progression; verify keyboard journey, reduced motion, no-JS readability, plan consistency, destination validity and no horizontal overflow. Scope lint/type checking to the new public components so validation does not inspect the excluded application. Capture actual measurements and distinguish local development results from production or physical-device verification.

Technical reference: https://gsap.com/docs/v3/Plugins/ScrollTrigger/ and https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/
