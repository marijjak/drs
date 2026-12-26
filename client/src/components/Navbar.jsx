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
        <Link to="/" className="logo">Ribolovne lokacije</Link>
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
            <NavLink to="/registracija">Registracija</NavLink>
          </>
        )}
      </nav>
      {greska && <p className="greska" role="alert">{greska}</p>}
    </header>
  );
}
