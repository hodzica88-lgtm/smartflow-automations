import type { MetadataRoute } from "next";

import { getRequestMarket } from "@/shared/i18n/request";

const DISALLOWED_PATHS = [
  "/api/",
  "/dashboard/",
  "/operator/",
  "/onboarding",
  "/login",
  "/forgot-password",
  "/team/",
  "/c/",
] as const;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { config, market } = await getRequestMarket();
  const allow = market === "us"
    ? ["/", "/blog", "/partner", "/impressum", "/datenschutz", "/agb", "/widerruf", "/kontakt", "/registrierung"]
    : ["/", "/partner", "/impressum", "/datenschutz", "/agb", "/widerruf", "/kontakt", "/registrierung"];

  return {
    rules: [
      {
        userAgent: "*",
        allow,
        disallow: [...DISALLOWED_PATHS],
      },
    ],
    sitemap: `${config.siteUrl}/sitemap.xml`,
    host: config.siteUrl,
  };
}