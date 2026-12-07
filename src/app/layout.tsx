import type { Metadata } from "next";
import type { ReactNode } from "react";
import "bootstrap/dist/css/bootstrap-grid.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Northstar — Student Management",
  description: "A beautifully designed student management workspace for modern schools.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
