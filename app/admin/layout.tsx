import { FIXED_ZOOM } from "@/lib/fixedZoom";

export const viewport = FIXED_ZOOM;

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
