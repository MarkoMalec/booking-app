# Phone UI rules (dashboard)

Phones are the main way people use the dashboard. Below `lg` (1024px) it must
look and feel like a native app, not a shrunken desktop. This is also the
design reference for the future native app on the same backend: build the web
version so it can be copied over screen by screen.

## The shell

- **Breakpoint.** `lg` and up shows the desktop sidebar. Below `lg` shows the phone
  shell. `useIsMobile()` (`src/lib/hooks/use-mobile.tsx`) uses the same
  breakpoint. Don't add a second one.
- **Navigation island** (`src/components/admin/MobileNavIsland.tsx`). This is the
  floating bar at the bottom and the main way to get around. Its tabs are the
  first `MOBILE_TAB_COUNT` entries of `MOBILE_TAB_IDS` in
  `src/lib/admin/navigation.ts` that the person may open. The last slot is
  always "Više", which opens the full sidebar as a swipeable bottom sheet.
  - To change the tabs, edit `MOBILE_TAB_IDS` and nothing else.
  - A label longer than ~9 characters gets a `shortLabel` in the registry.
  - Never add a second nav bar, hamburger or per-page tab bar on phones.
- **App bar.** It shows the page title (from the breadcrumbs) and a search
  button. Page actions belong in the page (`PageHeader` actions), not the app
  bar.
- **Bottom space.** The island covers `var(--island-space)` at the bottom.
  Anything `sticky` or `fixed` to the bottom of a dashboard page must add it,
  e.g. `bottom-[calc(1rem+var(--island-space))]`. On desktop it is about 0.
- **Typing.** On touch devices the island slides away while a text field has
  focus. Don't put anything you need while typing in the island.

## Sheets and dialogs

- Below 640px every `Dialog` and `AlertDialog` becomes a bottom sheet
  automatically (CSS in `globals.css`). Don't restyle dialogs per call site to
  get this.
- For a sheet the user should swipe away, such as menus, pickers or quick
  actions, use `~/components/ui/drawer` (Base UI Drawer). Don't hand-roll
  gestures, and don't add vaul or similar libraries.
- Search (`data-palette`) is the one dialog that drops from the top on phones,
  so the keyboard can't push it around.
- Side `Sheet`s are full width on phones (a pushed screen), ¾ width from `sm`.
- Keep sheet content short. If it needs more than ~1.5 screens, it is a page.

## Theme

- Read `resolvedTheme` from `next-themes`, never `theme`. `theme` is "system"
  for most people and says nothing about what is on screen.

## Touch and accessibility (non-negotiable)

- Touch targets: use the default shadcn/ui sizes (see AGENTS.md); never
  enlarge a `Button` or `Input` per call site to reach 44px. Primary
  navigation (the island) is 56px (`h-14`).
- Every control has a pressed state (`active:scale-[0.92]` to `[0.97]`, or a
  background change). Nothing may depend on hover alone.
- Icon-only buttons get an `aria-label` in Croatian. Nav uses `<nav aria-label>`
  and the current page gets `aria-current="page"`.
- Visible `focus-visible` rings everywhere. Use tokens only (`bg-sidebar`,
  `text-muted-foreground`, …), never raw colours. They are contrast-checked in
  light and dark.
- Text is at least 11px (island labels only). Body text is 14px or more.
- Respect safe areas. `viewport-fit=cover` is on, so edge-hugging UI pads itself
  with `env(safe-area-inset-*)`.

## Motion

- Every page rises in through
  `src/app/admin/[businessSlug]/[locationSlug]/template.tsx`. Don't add
  per-page enter animations on top. Don't use `<ViewTransition>` for whole
  pages: its snapshots ignore the scroll container's clip and paint over the
  app bar and the island.
- Shared-element and spring motion use `framer-motion` inside
  `<MotionConfig reducedMotion="user">`. CSS motion adds `motion-reduce:`
  fallbacks.
- Sheets use the iOS curve `cubic-bezier(0.32,0.72,0,1)`, 400–450ms. Taps and
  feedback take 150–250ms. Animate only `transform`, `translate`, `scale` and
  `opacity`.
- Motion must say something (where you went, what opened). Don't animate for
  decoration.

## Layout on phones

- Pages use `PageContainer` and `PageHeader` (see `src/components/admin/page/`).
  The shell gives 16px side padding, so don't add more.
- Prefer stacked cards or lists to wide tables. In a table that stays, put
  `max-sm:hidden` on secondary columns (head and cell). Fold anything still
  needed into the first cell with `sm:hidden`. A phone table must never scroll
  sideways.
- Icon boxes beside text get `shrink-0` (and `self-start` in a stretching flex
  row), or they get squeezed or stretched once the text wraps.
- Meta rows use separate chips with `gap`, not "·" runs: runs wrap into stray
  dots. E-mails and URLs truncate rather than break mid-word.
- Segmented switches (`ToggleGroup variant="segmented"`) scroll sideways by
  themselves. Don't wrap or clip them.
- No `autoFocus` on page load: on a phone it throws the keyboard up over the
  page. In a dialog the person just opened it's fine.
- Save bars (`SettingsSaveBar`) are sticky only while there's something to
  save on phones. When clean they sit at the end of the form.
- One primary action per screen, within thumb reach (lower half) when possible.

## Before you ship a phone change

Check it at 375×667 and 390×844, in light and dark, with a text field focused,
and with reduced motion on.
