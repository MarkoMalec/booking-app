/**
 * Marks a public booking page that belongs to a business on the free demo
 * plan. The page stays fully browsable; the booking itself is refused by the
 * API, so this makes the reason visible rather than surprising.
 */
export function DemoRibbon() {
  return (
    <div className="bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900">
      Demo prikaz — online rezervacije za ovaj salon još nisu aktivne.
    </div>
  );
}
