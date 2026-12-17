import { API_URL, posaljiZahtev } from "./klijent";

let sacuvane = null;

export const sacuvaneLokacije = () => sacuvane;

export async function sveLokacije() {
  sacuvane = (await posaljiZahtev("GET", "/api/locations")).lokacije;
  return sacuvane;
}

export const jednaLokacija = (id) => posaljiZahtev("GET", `/api/locations/${encodeURIComponent(id)}`);

export const urlSlikeLokacije = (slika) => (slika ? `${API_URL}/uploads/${slika}` : null);
