import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyGPT — AI Chat",
  description: "Private AI chat powered by A6API",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
