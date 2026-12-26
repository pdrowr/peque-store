import type { Metadata } from "next";
import { PUBLIC_SITE } from "./site";

export const NAILS_HOME_SCREEN: Metadata = {
  applicationName: "Peque Nails",
  appleWebApp: { capable: false, title: "Peque Nails" },
  manifest: `${PUBLIC_SITE}/nails.webmanifest`,
  icons: {
    icon: [{ url: `${PUBLIC_SITE}/nails-icon-192.png`, type: "image/png", sizes: "192x192" }, { url: `${PUBLIC_SITE}/nails-icon-512.png`, type: "image/png", sizes: "512x512" }],
    apple: [{ url: `${PUBLIC_SITE}/nails-icon-180.png`, type: "image/png", sizes: "180x180" }],
  },
};

export const NAILS_ADMIN_HOME_SCREEN: Metadata = {
  ...NAILS_HOME_SCREEN,
  appleWebApp: { capable: true, title: "Peque Nails", statusBarStyle: "default" },
  manifest: `${PUBLIC_SITE}/nails-admin.webmanifest`,
};
