import type { Metadata, Viewport } from "next";
// Two fonts only (see design/BRIEF.md), self-hosted from the packages.
// Headings: Plus Jakarta Sans. Body: Inter.
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Regal Cyber Academy",
    template: "%s · Regal Cyber Academy",
  },
  description: "Live, practical GRC training. Beginner to work-ready in 12 weeks.",
};

/* viewport-fit=cover lets the mobile tab bar pad itself clear of the home indicator. */
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
