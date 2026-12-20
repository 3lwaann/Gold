import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gold Research Observatory",
  description:
    "Live gold prices in USD and BHD, your own gold with profit and loss, U.S. macro indicators, comparison charts and gold news in one place.",
  appleWebApp: { capable: true, title: "Gold", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#eef1ed",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
