import { type Metadata, type Viewport } from "next";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Booking App poslovni dashboard",
  // Added to a phone's home screen, the dashboard opens as its own app.
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "sloth", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // Lets the app bar and the navigation island reach into the notch and home
  // indicator areas; they pad themselves with env(safe-area-inset-*).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3ecdd" },
    { media: "(prefers-color-scheme: dark)", color: "#102219" },
  ],
};

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
