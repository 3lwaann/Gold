import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gold Research Observatory",
  description:
    "Live gold prices in USD and BHD, your own gold with profit and loss, U.S. macro indicators, comparison charts and gold news in one place.",
  appleWebApp: { capable: true, title: "Gold", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef1ed" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1310" },
  ],
};

// Sets the saved or system theme before first paint so there is no flash.
const THEME_SCRIPT = `try{var t=localStorage.getItem("gro.theme");if(t==='"dark"'||(t!=='"light"'&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
