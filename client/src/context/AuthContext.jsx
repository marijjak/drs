import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import * as authApi from "../api/auth";
import { DOGADJAJ_ODJAVA, obrisiToken, sacuvajToken, uzmiToken } from "../api/klijent";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [korisnik, setKorisnik] = useState(null);
  const [ucitava, setUcitava] = useState(() => Boolean(uzmiToken()));
  const [greska, setGreska] = useState("");
  const { pathname } = useLocation();

  useEffect(() => {
    const ocisti = () => setKorisnik(null);
    window.addEventListener(DOGADJAJ_ODJAVA, ocisti);
    return () => window.removeEventListener(DOGADJAJ_ODJAVA, ocisti);
  }, []);

  const osveziKorisnika = useCallback(async () => {
    const token = uzmiToken();
    if (!token) return;
    try {
      const podaci = await authApi.trenutniKorisnik();
      if (uzmiToken() !== token) return;
      setKorisnik(podaci);
      setGreska("");
    } catch (e) {
      if (e.status !== 401) setGreska(e.greska || "Server trenutno nije dostupan.");
    } finally {
      setUcitava(false);
    }
  }, []);

  useEffect(() => {
    osveziKorisnika();
  }, [pathname, osveziKorisnika]);

  useEffect(() => {
    window.addEventListener("focus", osveziKorisnika);
    return () => window.removeEventListener("focus", osveziKorisnika);
  }, [osveziKorisnika]);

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
    <AuthContext.Provider value={{ korisnik, ucitava, greska, prijavi, odjavi, osveziKorisnika }}>
      {children}
    </AuthContext.Provider>
  );
}
