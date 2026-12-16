import { createContext, useContext, useEffect, useState } from "react";
import * as authApi from "../api/auth";
import { DOGADJAJ_ODJAVA, obrisiToken, sacuvajToken, uzmiToken } from "../api/klijent";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [korisnik, setKorisnik] = useState(null);
  const [ucitava, setUcitava] = useState(() => Boolean(uzmiToken()));
  const [greska, setGreska] = useState("");

  useEffect(() => {
    const ocisti = () => setKorisnik(null);
    window.addEventListener(DOGADJAJ_ODJAVA, ocisti);
    return () => window.removeEventListener(DOGADJAJ_ODJAVA, ocisti);
  }, []);

  useEffect(() => {
    if (!uzmiToken()) return undefined;
    let aktivno = true;
    authApi
      .trenutniKorisnik()
      .then((podaci) => aktivno && setKorisnik(podaci))
      .catch((e) => aktivno && e.status !== 401 && setGreska(e.greska || "Server trenutno nije dostupan."))
      .finally(() => aktivno && setUcitava(false));
    return () => {
      aktivno = false;
    };
  }, []);

  async function prijavi(email, lozinka) {
    const odgovor = await authApi.prijavi(email, lozinka);
    sacuvajToken(odgovor.token);
    setGreska("");
    setKorisnik(odgovor.korisnik);
  }

  async function odjavi() {
    try {
      await authApi.odjavi();
    } catch (e) {
      if (e.status !== 401) throw e;
    }
    obrisiToken();
    setKorisnik(null);
  }

  return (
    <AuthContext.Provider value={{ korisnik, ucitava, greska, prijavi, odjavi }}>
      {children}
    </AuthContext.Provider>
  );
}
