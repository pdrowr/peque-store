import type { Category, Product, Promo, Settings } from "./types";

type SeedProduct = Omit<Product, "images" | "active">;

export const SEED_PRODUCTS: SeedProduct[] = [
  { id: "p01", name: "Parka acolchada Winter", brand: "LA MORE Studio", gender: "women", cat: "clothing", kind: "coat", price: 89900, was: 129900, tone: "#E7DAF7", badge: "-30%", colors: ["#C9B8E8","#2A2A33","#E8C9B8"], sizes: ["XS","S","M","L"], rating: 4.8, reviews: 212, stock: 24, sku: "LM-COAT-001", desc: "Parka acolchada con relleno reciclado, capucha desmontable y bolsillos térmicos. Pensada para fines de semana de invierno sin perder estilo." },
  { id: "p02", name: "Zapatillas LXCON retro", brand: "Adidas Originals", gender: "men", cat: "shoes", kind: "sneaker", price: 74990, was: null, tone: "#CFE9EC", badge: "Nuevo", colors: ["#FFFFFF","#2A2A33","#3FB6C4"], sizes: ["40","41","42","43","44"], rating: 4.6, reviews: 88, stock: 12, sku: "LM-SNK-014", desc: "Silueta retro running con suela voluminosa y detalles en malla. Comodidad todo el día con un look noventero." },
  { id: "p03", name: "Jogger skinny light khaki", brand: "LA MORE Basics", gender: "men", cat: "clothing", kind: "joggers", price: 34990, was: 44990, tone: "#E3E7D6", badge: "-22%", colors: ["#B9C29A","#2A2A33","#7A8B5A"], sizes: ["S","M","L","XL"], rating: 4.4, reviews: 156, stock: 40, sku: "LM-PNT-022", desc: "Jogger de tiro medio en algodón orgánico, puños elásticos y caída entallada. El básico que combina con todo." },
  { id: "p04", name: "Bufanda oversize lana", brand: "LA MORE Studio", gender: "unisex", cat: "accessories", kind: "scarf", price: 24990, was: null, tone: "#F6D9C7", badge: null, colors: ["#E08A4B","#2A2A33","#C9B8E8"], sizes: ["Única"], rating: 4.9, reviews: 64, stock: 30, sku: "LM-ACC-031", desc: "Bufanda oversize tejida en mezcla de lana suave, ideal para capas. On. Layers." },
  { id: "p05", name: "Sneakers minimal cream", brand: "LA MORE Studio", gender: "women", cat: "shoes", kind: "shoe", price: 59990, was: null, tone: "#EFE9DD", badge: null, colors: ["#EFE9DD","#FFFFFF","#2A2A33"], sizes: ["36","37","38","39","40"], rating: 4.7, reviews: 143, stock: 18, sku: "LM-SNK-008", desc: "Zapatilla minimalista en cuero vegano color crema. Diseño limpio para el día a día." },
  { id: "p06", name: "Chaqueta mostaza corduroy", brand: "LA MORE Studio", gender: "men", cat: "clothing", kind: "jacket", price: 69990, was: null, tone: "#FBE7A8", badge: "Nuevo", colors: ["#F2C14E","#2A2A33","#7A8B5A"], sizes: ["S","M","L","XL"], rating: 4.5, reviews: 47, stock: 9, sku: "LM-JKT-017", desc: "Chaqueta en pana de algodón color mostaza, forro suave y corte regular. Layers. On. Layers." },
  { id: "p07", name: "Sweater knit lavanda", brand: "LA MORE Knit", gender: "women", cat: "clothing", kind: "knit", price: 44990, was: 54990, tone: "#E7DAF7", badge: "-18%", colors: ["#C9B8E8","#EFE9DD","#F4B8C9"], sizes: ["XS","S","M","L"], rating: 4.8, reviews: 98, stock: 22, sku: "LM-KNT-005", desc: "Sweater de punto suave en tono lavanda, cuello redondo y caída relajada." },
  { id: "p08", name: "Bolso tote canvas", brand: "LA MORE Basics", gender: "unisex", cat: "accessories", kind: "totebag", price: 19990, was: null, tone: "#D8EAD9", badge: null, colors: ["#9DCBA0","#EFE9DD","#2A2A33"], sizes: ["Única"], rating: 4.6, reviews: 271, stock: 60, sku: "LM-ACC-040", desc: "Tote de canvas resistente con asas reforzadas y bolsillo interior. El compañero diario." },
  { id: "p09", name: "Gorro tejido beanie", brand: "LA MORE Knit", gender: "unisex", cat: "accessories", kind: "hat", price: 14990, was: null, tone: "#F4B8C9", badge: null, colors: ["#F4B8C9","#2A2A33","#C9B8E8"], sizes: ["Única"], rating: 4.7, reviews: 120, stock: 45, sku: "LM-ACC-052", desc: "Beanie de punto grueso con vuelta, calidez y estilo en una sola pieza." },
  { id: "p10", name: "Vestido midi floral", brand: "LA MORE Studio", gender: "women", cat: "clothing", kind: "dress", price: 54990, was: null, tone: "#FBE7A8", badge: "Nuevo", colors: ["#F2C14E","#F4B8C9","#C9B8E8"], sizes: ["XS","S","M","L"], rating: 4.5, reviews: 33, stock: 14, sku: "LM-DRS-011", desc: "Vestido midi de viscosa con estampado floral, mangas globo y cintura ajustable." },
  { id: "p11", name: "Leggings active high-rise", brand: "LA MORE Active", gender: "women", cat: "activewear", kind: "pants", price: 29990, was: 39990, tone: "#CFE9EC", badge: "-25%", colors: ["#2A2A33","#3FB6C4","#F4B8C9"], sizes: ["XS","S","M","L"], rating: 4.9, reviews: 410, stock: 55, sku: "LM-ACT-003", desc: "Calza de tiro alto con tejido compresivo de secado rápido y bolsillo lateral." },
  { id: "p12", name: "Hoodie tech grey", brand: "LA MORE Active", gender: "men", cat: "activewear", kind: "hoodie", price: 39990, was: null, tone: "#E6E6EA", badge: null, colors: ["#9A9AA6","#2A2A33","#3FB6C4"], sizes: ["S","M","L","XL"], rating: 4.6, reviews: 77, stock: 28, sku: "LM-ACT-019", desc: "Polerón técnico con felpa liviana, capucha forrada y puños elásticos." },
  { id: "p13", name: "Botines chelsea negro", brand: "LA MORE Studio", gender: "women", cat: "shoes", kind: "boot", price: 84990, was: null, tone: "#E6E6EA", badge: null, colors: ["#2A2A33","#7A5A3A","#EFE9DD"], sizes: ["36","37","38","39","40"], rating: 4.7, reviews: 59, stock: 11, sku: "LM-BOT-006", desc: "Botín chelsea de cuero con elástico lateral y suela track. Clásico atemporal." },
  { id: "p14", name: "Lentes de sol round", brand: "LA MORE Studio", gender: "unisex", cat: "accessories", kind: "sunglasses", price: 22990, was: null, tone: "#FBE7A8", badge: null, colors: ["#2A2A33","#7A5A3A","#E08A4B"], sizes: ["Única"], rating: 4.4, reviews: 41, stock: 33, sku: "LM-ACC-061", desc: "Lentes redondos con filtro UV400 y marco acetato. Detalle que define el look." },
  { id: "p15", name: "Reloj análogo mesh", brand: "LA MORE Studio", gender: "unisex", cat: "accessories", kind: "watch", price: 64990, was: 79990, tone: "#D8EAD9", badge: "-19%", colors: ["#9DCBA0","#2A2A33","#E08A4B"], sizes: ["Única"], rating: 4.8, reviews: 28, stock: 7, sku: "LM-ACC-070", desc: "Reloj de pulsera con malla milanesa y caja delgada. Minimalismo en la muñeca." },
  { id: "p16", name: "Polera básica orgánica", brand: "LA MORE Basics", gender: "unisex", cat: "clothing", kind: "tshirt", price: 12990, was: null, tone: "#F6D9C7", badge: null, colors: ["#E08A4B","#FFFFFF","#2A2A33"], sizes: ["XS","S","M","L","XL"], rating: 4.5, reviews: 503, stock: 120, sku: "LM-TEE-001", desc: "Polera de algodón orgánico 180g, cuello redondo y corte regular. El básico esencial." },
  { id: "p17", name: "Camisa lino relajada", brand: "LA MORE Studio", gender: "men", cat: "clothing", kind: "shirt", price: 42990, was: null, tone: "#CFE9EC", badge: "Nuevo", colors: ["#A8D4DC","#EFE9DD","#2A2A33"], sizes: ["S","M","L","XL"], rating: 4.6, reviews: 36, stock: 19, sku: "LM-SHT-013", desc: "Camisa de lino con caída fluida, ideal para climas templados y looks casuales." },
  { id: "p18", name: "Gorra deportiva cap", brand: "LA MORE Active", gender: "unisex", cat: "activewear", kind: "cap", price: 16990, was: null, tone: "#CFE9EC", badge: null, colors: ["#3FB6C4","#2A2A33","#F4B8C9"], sizes: ["Única"], rating: 4.3, reviews: 64, stock: 38, sku: "LM-ACT-044", desc: "Gorra deportiva transpirable con cierre ajustable y visera curva." },
];

export const SEED_CATEGORIES: Category[] = [
  { id: "new", label: "New In", kind: "tshirt", sortOrder: 0, active: true },
  { id: "clothing", label: "Clothing", kind: "hoodie", sortOrder: 1, active: true },
  { id: "shoes", label: "Shoes", kind: "sneaker", sortOrder: 2, active: true },
  { id: "accessories", label: "Accessories", kind: "bag", sortOrder: 3, active: true },
  { id: "activewear", label: "Activewear", kind: "cap", sortOrder: 4, active: true },
  { id: "gifts", label: "Gifts & Living", kind: "watch", sortOrder: 5, active: true },
  { id: "inspiration", label: "Inspiration", kind: "sunglasses", sortOrder: 6, active: true },
];

export const SEED_PROMOS: Promo[] = [
  {
    id: "big", bg: "#BDEAF2", fg: "#0C5560", title: "GET UP TO 50% OFF", sub: "Liquidación de invierno", kind: null,
    gridPosition: 2, active: true,
    bolts: [
      { color: "#BA2454", style: { width: 54, top: 18, left: 24, transform: "rotate(-8deg)" } },
      { color: "#FFC93C", style: { width: 42, top: 90, left: 70, transform: "rotate(12deg)" } },
      { color: "#FFC93C", style: { width: 60, top: 30, right: 110, transform: "rotate(6deg)" } },
      { color: "#BA2454", style: { width: 34, bottom: 24, right: 60, transform: "rotate(-14deg)" } },
    ],
  },
  { id: "winter", bg: "#E2D4F4", fg: "#3D2A66", title: "Winter Weekends", sub: "Keep it casual", kind: "coat", bolts: null, gridPosition: 4, active: true },
  { id: "knit", bg: "#FBE08A", fg: "#6B5400", title: "New-In Knitwear", sub: "Layers. On. Layers.", kind: "knit", bolts: null, gridPosition: 9, active: true },
  { id: "textures", bg: "#F8C6DC", fg: "#7A2A4E", title: "New-Season Textures", sub: "Materiales que se sienten", kind: "scarf", bolts: null, gridPosition: 12, active: true },
];

export const SEED_SETTINGS: Settings = {
  storeName: "Peque Shop",
  whatsappNumber: "56912345678",
  shippingCost: 3990,
  freeShippingFrom: 40000,
};

export const seedProducts = (): Product[] => SEED_PRODUCTS.map((p) => ({ ...p, images: [], active: true }));
