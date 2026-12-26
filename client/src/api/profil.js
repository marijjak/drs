import { API_URL, posaljiZahtev } from "./klijent";

export const mojProfil = () => posaljiZahtev("GET", "/api/users/me");

export const izmeniProfil = (podaci) => posaljiZahtev("PUT", "/api/users/me", podaci);

export function postaviSliku(fajl) {
  const forma = new FormData();
  forma.append("slika", fajl);
  return posaljiZahtev("POST", "/api/users/me/image", forma);
}

export const zatraziUloguAutora = () => posaljiZahtev("POST", "/api/users/me/role-request");

export const urlSlike = (slika) => (slika ? `${API_URL}/uploads/${slika}` : null);
