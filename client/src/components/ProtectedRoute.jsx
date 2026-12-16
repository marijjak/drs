import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ uloge }) {
  const { korisnik, ucitava, greska } = useAuth();
  const lokacija = useLocation();

  if (ucitava) return <p className="stanje">Učitavanje…</p>;
  if (greska && !korisnik) return <p className="stanje" role="alert">{greska} Osvežite stranicu.</p>;
  if (!korisnik) return <Navigate to="/prijava" replace state={{ odakle: lokacija.pathname }} />;
  if (uloge && !uloge.includes(korisnik.uloga)) {
    return (
      <section className="stanje">
        <h1>Nemate pristup</h1>
        <p>Ova stranica nije dostupna za vašu ulogu.</p>
      </section>
    );
  }
  return <Outlet />;
}
