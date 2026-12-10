import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/store/provider";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Azim & Co. admin", template: "%s · Azim & Co. admin" },
  description: "Stock, products and website content for Azim & Co.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <StoreProvider>
          <TooltipProvider>{children}</TooltipProvider>
          {/* Raised clear of a form's sticky save bar (about 57 px high, 93 px on phones). */}
          <Toaster position="bottom-right" offset={{ bottom: 80, right: 24 }} mobileOffset={{ bottom: 104 }} />
        </StoreProvider>
      </body>
    </html>
  );
}
