import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SRIJIT — Digital Studio",
  description: "Portfolio of Srijit, an AI/ML and IoT builder.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
