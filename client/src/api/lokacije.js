import { API_URL, posaljiZahtev } from "./klijent";

let sacuvane = null;

export const sacuvaneLokacije = () => sacuvane;

export async function sveLokacije() {
  sacuvane = (await posaljiZahtev("GET", "/api/locations")).lokacije;
  return sacuvane;
}

export const jednaLokacija = (id) => posaljiZahtev("GET", `/api/locations/${encodeURIComponent(id)}`);

export const prognozaLokacije = (id) => posaljiZahtev("GET", `/api/locations/${id}/forecast`);

export const oceniLokaciju = (id, ocena) => posaljiZahtev("POST", `/api/locations/${id}/rating`, { ocena });

export const dodajOmiljenu = (id) => posaljiZahtev("POST", `/api/locations/${id}/favorite`);

export const ukloniOmiljenu = (id) => posaljiZahtev("DELETE", `/api/locations/${id}/favorite`);

export const omiljeneLokacije = async () => (await posaljiZahtev("GET", "/api/users/me/favorites")).lokacije;

export const mojeLokacije = async () => (await posaljiZahtev("GET", "/api/locations/mine")).lokacije;

export const urlSlikeLokacije = (slika) => (slika ? `${API_URL}/uploads/${slika}` : null);
