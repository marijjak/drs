import { API_URL, posaljiZahtev, uzmiToken } from "./klijent";

export const statistika = () => posaljiZahtev("GET", "/api/admin/stats");

export const sviKorisnici = () => posaljiZahtev("GET", "/api/admin/users");

export const obrisiKorisnika = (id) => posaljiZahtev("DELETE", `/api/admin/users/${id}`);

export const zahteviZaUlogu = () => posaljiZahtev("GET", "/api/admin/role-requests");

export const odluciOZahtevu = (id, odluka, razlog) =>
  posaljiZahtev("PUT", `/api/admin/role-requests/${id}`, { odluka, razlog });

// Zove naNovZahtev za svaki zahtev koji stigne uživo. Vraća funkciju koja zatvara vezu.
export function slusajNoveZahteve(naNovZahtev) {
  const adresa = API_URL.replace(/^http/, "ws");
  const ws = new WebSocket(`${adresa}/ws/admin?token=${encodeURIComponent(uzmiToken())}`);
  ws.onmessage = (dogadjaj) => {
    const poruka = JSON.parse(dogadjaj.data);
    if (poruka.tip === "nov_zahtev_za_ulogu") naNovZahtev(poruka);
  };
  return () => ws.close();
}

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
