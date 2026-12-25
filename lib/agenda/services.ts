import { cents } from "@/lib/salon/money";
import type { PublicService } from "./types";

export const MAX_QUANTITY = 20;

export type Quantities = Record<string, number>;

export const quantityOf = (service: Pick<PublicService, "id" | "per_unit">, quantities: Quantities) => (service.per_unit ? quantities[service.id] ?? 1 : 1);

export const toItems = (services: PublicService[], quantities: Quantities) =>
  services.map((s) => {
    const quantity = quantityOf(s, quantities);
    return { id: s.id, name: quantity > 1 ? `${s.name} ×${quantity}` : s.name, price_usd: cents(s.price_usd * quantity) };
  });

export const lacksMain = (chosen: Pick<PublicService, "is_addon">[], available: Pick<PublicService, "is_addon">[]) =>
  available.some((s) => !s.is_addon) && chosen.every((s) => s.is_addon);
