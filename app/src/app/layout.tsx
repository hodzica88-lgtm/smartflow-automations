import type { Metadata, Viewport } from "next";

import { SITE_NAME, VARNITO_ORGANIZATION } from "@/shared/config/site";
import { getMarketCopy } from "@/shared/i18n/copy";
import { getRequestMarket } from "@/shared/i18n/request";
import { AnalyticsConsentBanner } from "@/shared/ui/AnalyticsConsentBanner";
import { PostHogProvider } from "@/shared/ui/PostHogProvider";
import PublicSiteHelp from "@/shared/ui/PublicSiteHelp";

import "./globals.css";

export const generateMetadata = async (): Promise<Metadata> => {
  const { config } = await getRequestMarket();
  const copy = getMarketCopy(config.code);
  const socialImage = {
    url: "/varnito-gold-emblem.png",
    width: 512,
    height: 512,
    alt: "Varnito",
  };

  return {
    metadataBase: new URL(config.siteUrl),
    applicationName: "Varnito Control Center",
    title: {
      default: SITE_NAME,
      template: `%s | ${SITE_NAME}`,
    },
    description: copy.siteDescription,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.ico", type: "image/x-icon" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
      shortcut: ["/favicon.ico"],
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: SITE_NAME,
      description: copy.siteDescription,
      url: config.siteUrl,
      ...(config.code === "us" ? { images: [socialImage] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_NAME,
      description: copy.siteDescription,
      ...(config.code === "us" ? { images: [socialImage.url] } : {}),
    },
  };
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090a0f",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { config, market } = await getRequestMarket();

  return (
    <html lang={config.language}>
      <body>
        {market === "us" ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Organization",
                "@id": "https://varnito.com/#organization",
                ...VARNITO_ORGANIZATION,
              }),
            }}
          />
        ) : null}
        <PostHogProvider>
          {children}
          <AnalyticsConsentBanner />
        </PostHogProvider>
        <PublicSiteHelp market={market} />
      </body>
    </html>
  );
}
