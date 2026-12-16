import { posaljiZahtev } from "./klijent";

export const registruj = (podaci) => posaljiZahtev("POST", "/api/auth/register", podaci);
export const prijavi = (email, lozinka) => posaljiZahtev("POST", "/api/auth/login", { email, lozinka });
export const odjavi = () => posaljiZahtev("POST", "/api/auth/logout");
export const trenutniKorisnik = () => posaljiZahtev("GET", "/api/users/me");
