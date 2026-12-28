import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anek-latin/wdth.css";
import "@fontsource-variable/anek-devanagari/wdth.css";
import "./globals.css";
import { SCHOOL } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: `${SCHOOL.portal} | ${SCHOOL.name}`, template: `%s | ${SCHOOL.name}` },
  description: `Send winter vacation homework, projects, photos and videos to ${SCHOOL.name}, ${SCHOOL.city}.`,
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#0a1838" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
