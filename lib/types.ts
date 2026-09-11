export type Gender = "women" | "men" | "unisex";

export type Product = {
  id: string;
  sku: string;
  name: string;
  brand: string;
  gender: Gender;
  cat: string;
  kind: string;
  price: number;
  was: number | null;
  tone: string;
  badge: string | null;
  colors: string[];
  sizes: string[];
  rating: number;
  reviews: number;
  stock: number;
  desc: string;
  images: string[];
  active: boolean;
};

export type Category = {
  id: string;
  label: string;
  kind: string;
  sortOrder: number;
  active: boolean;
};

export type PromoBolt = {
  color: string;
  style: Record<string, string | number>;
};

export type Promo = {
  id: string;
  title: string;
  sub: string | null;
  bg: string;
  fg: string;
  kind: string | null;
  bolts: PromoBolt[] | null;
  gridPosition: number;
  active: boolean;
};

export type Settings = {
  storeName: string;
  whatsappNumber: string;
  shippingCost: number;
  freeShippingFrom: number;
};

export type Catalog = {
  products: Product[];
  categories: Category[];
  promos: Promo[];
  settings: Settings;
  source: "supabase" | "seed";
};

export type CartItem = {
  key: string;
  id: string;
  sku: string;
  name: string;
  kind: string;
  tone: string;
  image: string | null;
  price: number;
  color: string;
  size: string;
  qty: number;
};

export type OrderStatus = "pendiente" | "pagado" | "enviado" | "entregado" | "cancelado";

export const ORDER_STATUSES: OrderStatus[] = ["pendiente", "pagado", "enviado", "entregado", "cancelado"];

export type Order = {
  id: string;
  number: number;
  customerName: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  note: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
};

export type OrderItem = {
  id: string;
  productId: string | null;
  name: string;
  sku: string;
  color: string;
  size: string;
  qty: number;
  unitPrice: number;
};

export type ProductRow = {
  id: string;
  sku: string;
  name: string;
  brand: string;
  gender: Gender;
  category_id: string;
  icon_kind: string;
  price: number;
  was: number | null;
  tone: string;
  badge: string | null;
  colors: string[];
  sizes: string[];
  rating: number;
  reviews: number;
  stock: number;
  description: string;
  active: boolean;
  product_images?: { storage_path: string; sort_order: number }[];
};

export type CategoryRow = {
  id: string;
  label: string;
  icon_kind: string;
  sort_order: number;
  active: boolean;
};

export type PromoRow = {
  id: string;
  title: string;
  subtitle: string | null;
  bg: string;
  fg: string;
  icon_kind: string | null;
  bolts: PromoBolt[] | null;
  grid_position: number;
  active: boolean;
};

export type OrderRow = {
  id: string;
  number: number;
  customer_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  note: string | null;
  subtotal: number;
  shipping: number;
  total: number;
  status: OrderStatus;
  created_at: string;
  order_items?: OrderItemRow[];
};

export type OrderItemRow = {
  id: string;
  product_id: string | null;
  name: string;
  sku: string;
  color: string;
  size: string;
  qty: number;
  unit_price: number;
};
