import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import { MotionProvider } from "@/components/motion/MotionProvider";
import "./globals.css";

// Open Sans is the FinStreak interface face (Brand Kit v2). Medium 500 labels, SemiBold 600 headings, Regular 400 body.
const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const SITE_URL = "https://finstreak.app";
const TITLE = "FinStreak - Your money habits, built one day at a time";
const DESCRIPTION =
  "FinStreak is a personal finance app for how India earns. Spend two minutes a day on your R-Streak and watch your FinScore rise.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: "FinStreak",
    locale: "en_IN",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "FinStreak" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.png"],
  },
};

/** Organization and website data for search engines. No social profiles are listed until they are verified. */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "FinStreak",
      url: SITE_URL,
      logo: `${SITE_URL}/brand/app-icon-1024.png`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "FinStreak",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

/** Runs before the first paint so a saved theme never flashes the wrong colours. Static text only. */
const themeScript = `(function(){try{var t=localStorage.getItem('finstreak-theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${openSans.variable} h-full`}>
      <body className="min-h-dvh">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
