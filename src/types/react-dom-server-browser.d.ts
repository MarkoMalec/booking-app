/**
 * `@types/react-dom` v18 does not declare the browser server build. The e-mail
 * renderer imports it because Next.js blocks `react-dom/server` inside the
 * app-router module graph, while the browser build offers the same synchronous
 * `renderToStaticMarkup`.
 */
declare module "react-dom/server.browser" {
  import type { ReactNode } from "react";

  export function renderToStaticMarkup(element: ReactNode): string;
  export function renderToString(element: ReactNode): string;
}
