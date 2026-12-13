import { PageContainer } from "~/components/admin/page/PageContainer";

/**
 * The settings area. Its menu lives in the sidebar, which switches to it on
 * settings pages (`AppSidebar`), so the page gets the full width. On phones
 * "Sve postavke" (the breadcrumb's Postavke) is the index.
 */
export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PageContainer className="space-y-6">{children}</PageContainer>;
}
