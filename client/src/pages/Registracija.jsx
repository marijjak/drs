import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { registruj } from "../api/auth";
import Polje from "../components/Polje";
import StranaNaloga from "../components/StranaNaloga";
import { useAuth } from "../context/AuthContext";
import podVodom from "../slike/pod-vodom.jpg";
import { danas, greskeSaServera, proveriRegistraciju } from "../utils/validacija";

const PRAZNA = {
  ime: "", prezime: "", email: "", datum_rodjenja: "", pol: "", drzava: "", ulica: "", broj: "",
  lozinka: "", ponovljena: "",
};

export default function Registracija() {
  const { korisnik, ucitava } = useAuth();
  const [forma, setForma] = useState(PRAZNA);
  const [greske, setGreske] = useState({});
  const [poruka, setPoruka] = useState("");
  const [salje, setSalje] = useState(false);
  const navigate = useNavigate();

  if (ucitava) return <p className="stanje">Učitavanje…</p>;
  if (korisnik) return <Navigate to="/" replace />;

  const polje = (ime) => ({
    name: ime,
    value: forma[ime],
    greska: greske[ime],
    onChange: (e) => setForma({ ...forma, [ime]: e.target.value }),
  });

  async function posalji(e) {
    e.preventDefault();
    const nove = proveriRegistraciju(forma);
    setGreske(nove);
    setPoruka("");
    if (Object.keys(nove).length) return;

    const { ponovljena, ...podaci } = forma;
    setSalje(true);
    try {
      await registruj(podaci);
      navigate("/prijava", {
        replace: true,
        state: { email: forma.email.trim(), poruka: "Nalog je napravljen. Sada se prijavite." },
      });
    } catch (err) {
      setGreske(greskeSaServera(err.greske));
      setPoruka(err.greska || (err.greske ? "Proverite označena polja." : "Registracija nije uspela."));
      setSalje(false);
    }
  }

  return (
    <StranaNaloga slika={podVodom} naslov="Registracija" poruka="Napravite nalog" siroka
      opis="Čuvajte omiljene lokacije, beležite ulove i ocenite mesta na kojima ste pecali.">
      <title>Registracija | Ribolovne lokacije</title>
      {poruka && <p className="greska" role="alert">{poruka}</p>}
      <form onSubmit={posalji} noValidate>
        <div className="mreza">
          <Polje naziv="Ime" autoComplete="given-name" {...polje("ime")} />
          <Polje naziv="Prezime" autoComplete="family-name" {...polje("prezime")} />
          <Polje naziv="Email" type="email" autoComplete="email" {...polje("email")} />
          <Polje naziv="Datum rođenja" type="date" max={danas()} autoComplete="bday" {...polje("datum_rodjenja")} />
          <Polje naziv="Pol" {...polje("pol")}>
            <option value="">Izaberite</option>
            <option value="muski">Muški</option>
            <option value="zenski">Ženski</option>
          </Polje>
          <Polje naziv="Država" autoComplete="country-name" {...polje("drzava")} />
          <Polje naziv="Ulica" {...polje("ulica")} />
          <Polje naziv="Broj" {...polje("broj")} />
          <Polje naziv="Lozinka" type="password" autoComplete="new-password" pomoc="Najmanje 8 znakova."
            {...polje("lozinka")} />
          <Polje naziv="Ponovite lozinku" type="password" autoComplete="new-password" {...polje("ponovljena")} />
        </div>
        <button type="submit" disabled={salje}>{salje ? "Slanje…" : "Registruj se"}</button>
      </form>
      <p>Već imate nalog? <Link to="/prijava">Prijavite se</Link></p>
    </StranaNaloga>
  );
}
