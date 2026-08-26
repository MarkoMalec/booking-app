import { getDashboardPageContext } from "~/lib/location/context";

export default async function LocationDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await getDashboardPageContext();
  return children;
}
