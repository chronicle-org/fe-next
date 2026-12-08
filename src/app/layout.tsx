import type { Metadata } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "next-themes";
import NoSSRNavigation from "@/components/ui/NoSSRNavigation";
import { VerifyEmailBanner } from "@/components/ui/VerifyEmailBanner";
import ButtonBackToTop from "@/components/ui/ButtonBackToTop";
import OverlayScrollbar from "@/components/ui/OverlayScrollbar";
import Providers from "./provider";
import { Toaster } from "sonner";
import { siteUrl } from "@/lib/server/post";
import { DEFAULT_COLOR_SCHEME, colorSchemeInitScript } from "@/lib/colorScheme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: "Chronicle",
  description: "Share your stories with the world.",
  openGraph: {
    title: "Chronicle",
    description: "Share your stories with the world.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Chronicle",
    description: "Share your stories with the world.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-accent={DEFAULT_COLOR_SCHEME} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: colorSchemeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${newsreader.variable} antialiased min-h-screen flex flex-col`}
      >
        <Providers>
          <ThemeProvider
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <NoSSRNavigation />
            <VerifyEmailBanner />
            {children}
            <ButtonBackToTop />
            <OverlayScrollbar />
            <Toaster position="top-right" richColors closeButton />
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}