export const CLP = (n: number) => "$" + Math.round(n).toLocaleString("es-CL");

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
