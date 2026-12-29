import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GPT-6.2 Sol",
  description: "AI Chat powered by GPT-6.2 Sol",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
  themeColor: "#06151d",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" style={{ backgroundColor: "#06151d" }}>
      <body style={{ minHeight: "100dvh", margin: 0, backgroundColor: "#06151d" }}>{children}</body>
    </html>
  );
}
