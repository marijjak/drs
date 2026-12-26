import { posaljiZahtev } from "./klijent";

export const statistika = () => posaljiZahtev("GET", "/api/admin/stats");

export const napraviIzvestaj = () => posaljiZahtev("POST", "/api/admin/reports");

export const stanjeIzvestaja = (id) => posaljiZahtev("GET", `/api/admin/reports/${id}`);

// Običan link ne može da pošalje token, pa se PDF preuzima zahtevom i čuva preko privremenog linka.
export async function preuzmiIzvestaj(id) {
  const pdf = await posaljiZahtev("GET", `/api/admin/reports/${id}/pdf`, undefined, { responseType: "blob" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(pdf);
  link.download = "izvestaj.pdf";
  link.click();
  URL.revokeObjectURL(link.href);
}
