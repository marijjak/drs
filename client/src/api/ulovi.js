import { posaljiZahtev } from "./klijent";

// Slika ne može da stane u JSON, pa se tada šalje forma sa podacima u polju "podaci".
function telo(podaci, slika) {
  if (!slika) return podaci;
  const forma = new FormData();
  forma.append("podaci", JSON.stringify(podaci));
  forma.append("slika", slika);
  return forma;
}

export const mojiUlovi = async () => (await posaljiZahtev("GET", "/api/users/me/catches")).ulovi;

export const dodajUlov = (idLokacije, podaci, slika) =>
  posaljiZahtev("POST", `/api/locations/${idLokacije}/catches`, telo(podaci, slika));

export const izmeniUlov = (id, podaci, slika) => posaljiZahtev("PUT", `/api/catches/${id}`, telo(podaci, slika));

export const obrisiUlov = (id) => posaljiZahtev("DELETE", `/api/catches/${id}`);
