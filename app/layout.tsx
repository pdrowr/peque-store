import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Peque Shop · Tienda",
  description: "Tienda de moda Peque Shop: catálogo, carrito y pedidos por WhatsApp.",
  keywords: ["Peque Shop", "tienda de moda", "ropa", "zapatillas", "accesorios", "pedidos por WhatsApp"],
  applicationName: "Peque Shop",
  openGraph: { siteName: "Peque Shop", title: "Peque Shop · Tienda", description: "Tienda de moda Peque Shop: catálogo, carrito y pedidos por WhatsApp.", locale: "es_CL", type: "website", images: [{ url: "/logo-peque-shop.png", width: 1200, height: 1600, alt: "Peque Shop" }] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={poppins.variable}>
      <body>{children}</body>
    </html>
  );
}
