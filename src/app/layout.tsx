import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RecallMe",
  description: "Voice-first event memory copilot for builders."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
