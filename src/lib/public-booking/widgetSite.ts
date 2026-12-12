/**
 * The customer site the widget was loaded on, or null when the load does not
 * look like a real installation: no reported parent, a referrer from another
 * site than the one reported, or the app itself (the dashboard's preview).
 *
 * Both inputs come from the browser and can be forged by a hand-made request.
 * That is acceptable for an "installed" label and nothing more.
 */
export function widgetSiteOrigin(
  parentOrigin: string | undefined,
  referer: string | null,
  appHost: string | null,
): string | null {
  if (!parentOrigin || !referer) return null;
  let parent: URL;
  let from: URL;
  try {
    parent = new URL(parentOrigin);
    from = new URL(referer);
  } catch {
    return null;
  }
  if (from.origin !== parent.origin) return null;
  if (appHost && parent.host === appHost) return null;
  return parent.origin;
}
