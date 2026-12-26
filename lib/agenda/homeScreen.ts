import type { Metadata } from "next";

// Phones download these without the visitor's cookies, and Vercel asks for a login on every other address of the project.
const PUBLIC_SITE = "https://peque-store.vercel.app";

export const NAILS_HOME_SCREEN: Metadata = {
  applicationName: "Peque Nails",
  appleWebApp: { capable: false, title: "Peque Nails" },
  manifest: `${PUBLIC_SITE}/nails.webmanifest`,
  icons: {
    icon: [{ url: `${PUBLIC_SITE}/nails-icon-192.png`, type: "image/png", sizes: "192x192" }, { url: `${PUBLIC_SITE}/nails-icon-512.png`, type: "image/png", sizes: "512x512" }],
    apple: [{ url: `${PUBLIC_SITE}/nails-icon-180.png`, type: "image/png", sizes: "180x180" }],
  },
};
