import type { Metadata } from "next";

export const NAILS_HOME_SCREEN: Metadata = {
  applicationName: "Peque Nails",
  appleWebApp: { capable: false, title: "Peque Nails" },
  manifest: "/nails.webmanifest",
  icons: {
    icon: [{ url: "/nails-icon-192.png", type: "image/png", sizes: "192x192" }, { url: "/nails-icon-512.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/nails-icon-180.png", type: "image/png", sizes: "180x180" }],
  },
};
