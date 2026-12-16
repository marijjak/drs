import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Pocetna() {
  const { korisnik, ucitava } = useAuth();

  return (
    <section className="uvod">
      <h1>{korisnik ? `Dobro došli, ${korisnik.ime}` : "Podelite mesta na kojima riba grize"}</h1>
      <p>Platforma za razmenu ribolovnih lokacija i ulova.</p>
      {!korisnik && !ucitava && (
        <div className="akcije">
          <Link className="dugme" to="/registracija">Napravi nalog</Link>
          <Link className="dugme sekundarno" to="/prijava">Prijavi se</Link>
        </div>
      )}
      {korisnik && (
        <div className="akcije">
          <Link className="dugme" to="/profil">Moj profil</Link>
          {korisnik.uloga === "admin" && <Link className="dugme sekundarno" to="/admin/zahtevi">Zahtevi za ulogu</Link>}
        </div>
      )}
    </section>
  );
}
