export const APPAREL_ICONS: Record<string, string> = {
  tshirt:    "M8 4 4 7l2 3 2-1v8h8v-8l2 1 2-3-4-3-2 2H10z",
  hoodie:    "M8 5 5 8l2 2v9h10v-9l2-2-3-3-2 3h-4zM9 5c0 2 6 2 6 0",
  jacket:    "M9 4 5 6v13h5V8m0-4 2 3 2-3m-4 0h4m1 0 4 2v13h-5V8M12 7v12",
  pants:     "M8 4h8l-.5 16h-3L12 10l-.5 10h-3z",
  joggers:   "M8 4h8v6l-.5 10h-3L12 12l-.5 8h-3zM8 4h8",
  dress:     "M9 4 8 7l-2 3 2 1-1 9h10l-1-9 2-1-2-3-1-3-2 2z",
  coat:      "M9 4 6 6v14h12V6l-3-2-3 2zM12 6v14M9 4h6",
  shoe:      "M3 14h6l3-2 4 1c3 0 5 1 5 3v2H3zM9 14V9",
  sneaker:   "M3 15c0-2 1-3 3-4l3-2 2 3 4 1c3 .5 4 1.5 4 3v2H3zM6 16h14",
  boot:      "M9 4v9l-3 1c-2 .6-3 1.6-3 3v2h12v-3l-2-1V4z",
  bag:       "M6 8h12l1 12H5zM9 8c0-2 1-3 3-3s3 1 3 3",
  totebag:   "M6 8h12v12H6zM9 8V6a3 3 0 0 1 6 0v2",
  hat:       "M5 17c0-1 3-2 7-2s7 1 7 2-3 2-7 2-7-1-7-2zM8 16c0-5 1-9 4-9s4 4 4 9",
  cap:       "M4 15c0-5 4-8 8-8s8 1 8 5l-8 1zM4 15h16v2H4z",
  scarf:     "M8 4c-2 4-2 9 0 14m8-14c2 4 2 9 0 14M8 18h8v2H8z",
  sunglasses:"M3 9h7v4a2 2 0 0 1-4 0V9zM14 9h7v4a2 2 0 0 1-4 0V9zM10 10h4",
  watch:     "M9 4h6v4M9 16v4h6v-4M7 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0z",
  knit:      "M7 5 5 8v11h14V8l-2-3-3 2-2-1-2 1zM7 9l10 0M7 13l10 0",
  shirt:     "M8 4 4 7l2 3 2-1v8h8v-8l2 1 2-3-4-3v3h-2V4h-4v3H10V4z",
};

export const ICON_KINDS = Object.keys(APPAREL_ICONS);

export function iconPath(kind: string | null | undefined) {
  return APPAREL_ICONS[kind ?? ""] ?? APPAREL_ICONS.tshirt;
}
