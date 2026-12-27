import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { korisnik, ucitava, odjavi } = useAuth();
  const [greska, setGreska] = useState("");
  const navigate = useNavigate();

  async function klikOdjava() {
    setGreska("");
    try {
      await odjavi();
      navigate("/prijava", { replace: true });
    } catch (e) {
      setGreska(e.greska || "Odjava nije uspela.");
    }
  }

  return (
    <header className="zaglavlje">
      <nav className="navigacija" aria-label="Glavna navigacija">
        <Link to="/" className="logo">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 12c3-4.6 6.7-6.6 10.6-6.6 2.9 0 5 1.5 6.6 3.7L22.5 6v12l-3.3-3.1c-1.6 2.2-3.7 3.7-6.6 3.7C8.7 18.6 5 16.6 2 12z" />
            <circle cx="7.6" cy="11" r="1.2" />
          </svg>
          Ribolovne lokacije
        </Link>
        <NavLink to="/" end>Lokacije</NavLink>
        {korisnik && <NavLink to="/omiljene">Moje omiljene</NavLink>}
        {["ribolovac", "autor"].includes(korisnik?.uloga) && <NavLink to="/moji-ulovi">Moji ulovi</NavLink>}
        {korisnik && <NavLink to="/profil">Moj profil</NavLink>}
        {korisnik?.uloga === "autor" && <NavLink to="/moje-lokacije">Moje lokacije</NavLink>}
        {korisnik?.uloga === "admin" && (
          <>
            <NavLink to="/admin" end>Pregled</NavLink>
            <NavLink to="/admin/korisnici">Korisnici</NavLink>
            <NavLink to="/admin/zahtevi">Zahtevi</NavLink>
          </>
        )}
        <span className="razmak" />
        {korisnik && (
          <>
            <span className="ime">{korisnik.ime} <small>{korisnik.uloga}</small></span>
            <button type="button" className="sekundarno" onClick={klikOdjava}>Odjavi se</button>
          </>
        )}
        {!korisnik && !ucitava && (
          <>
            <NavLink to="/prijava">Prijava</NavLink>
            <NavLink to="/registracija" className="istaknuto">Registracija</NavLink>
          </>
        )}
      </nav>
      {greska && <p className="greska" role="alert">{greska}</p>}
    </header>
  );
}
