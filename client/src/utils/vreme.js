export const vreme = (iso) =>
  new Date(iso).toLocaleString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
