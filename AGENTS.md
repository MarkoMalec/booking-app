<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Phone UI

Phones are the primary device for the dashboard. Any change to dashboard UI must follow @MOBILE_UI.md (loaded automatically by Claude; other agents: read that file).

# shadcn/ui: one design system, used as is

Consistency is the top UI priority. `src/components/ui/` is the app's design
system (shadcn/ui). Build every screen from it, the way shadcn apps are meant
to be built.

- **Reuse, don't reinvent.** If `ui/` has a component for it (Button, Input,
  Badge, Card, Dialog, Checkbox, …), use that component. Never hand-roll a
  styled `<button>`, input, checkbox or dialog. Use `render={<Link … />}` to
  make a component a link.
- **Defaults first.** Use the component's own `variant` and `size` props
  (`variant="outline"`, `size="sm"`, …) and otherwise its defaults: the same
  heights, paddings, radii and colours as every other screen. Layout classes
  (`w-full`, `shrink-0`, margins, flex/grid placement) are always fine.
- **Small tweaks only when truly needed.** A slight call-site adjustment is
  allowed when a screen really needs it, but it is the exception: no bigger
  heights "for touch", no custom colours, no restyling to taste.
- **Leave `ui/` alone.** The design is set. Don't edit the components in `ui/`
  to fit one screen; change them only when the design itself changes. A
  missing component is added as the stock shadcn/ui version.
- The cream sign-in and sign-up screens keep their own brand styling from
  `src/components/auth/auth-ui.tsx`. Reuse those classes there.
