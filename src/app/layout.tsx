import "~/styles/globals.css";

import { Poppins } from "next/font/google";
import { type Metadata } from "next";

const poppins = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Booking App",
    template: "%s | Booking App",
  },
  description: "Online rezervacije i upravljanje poslovnim rasporedom.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="hr"
      className={`${poppins.className} ${poppins.variable}`}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
