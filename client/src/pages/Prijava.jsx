import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Polje from "../components/Polje";
import StranaNaloga from "../components/StranaNaloga";
import { useAuth } from "../context/AuthContext";
import jezero from "../slike/jezero.jpg";
import { trajanje } from "../utils/validacija";

export default function Prijava() {
  const { korisnik, ucitava, prijavi } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email || "");
  const [lozinka, setLozinka] = useState("");
  const [greske, setGreske] = useState({});
  const [poruka, setPoruka] = useState("");
  const [salje, setSalje] = useState(false);
  const [blokada, setBlokada] = useState(null);
  const [sada, setSada] = useState(() => Date.now());

  const preostalo = blokada ? Math.max(Math.ceil((blokada.istice - sada) / 1000), 0) : 0;
  const blokiran = preostalo > 0 && blokada.email === email.trim().toLowerCase();

  useEffect(() => {
    if (!blokada) return undefined;
    const tajmer = setInterval(() => setSada(Date.now()), 1000);
    return () => clearInterval(tajmer);
  }, [blokada]);

  if (ucitava) return <p className="stanje">Učitavanje…</p>;
  if (korisnik) return <Navigate to={state?.odakle || "/"} replace />;

  async function posalji(e) {
    e.preventDefault();
    const nove = {};
    if (!email.trim()) nove.email = "Unesite email.";
    if (!lozinka) nove.lozinka = "Unesite lozinku.";
    setGreske(nove);
    setPoruka("");
    if (Object.keys(nove).length) return;

    setSalje(true);
    try {
      await prijavi(email.trim(), lozinka);
    } catch (err) {
      setLozinka("");
      if (err.status === 429) {
        const pocetak = Date.now();
        setSada(pocetak);
        setBlokada({ email: email.trim().toLowerCase(), istice: pocetak + err.preostalo_sekundi * 1000 });
      } else {
        const pokusaji = err.preostalo_pokusaja ? ` Preostalo pokušaja: ${err.preostalo_pokusaja}.` : "";
        setPoruka((err.greska || "Prijava nije uspela.") + pokusaji);
      }
    } finally {
      setSalje(false);
    }
  }

  return (
    <StranaNaloga slika={jezero} naslov="Prijava" poruka="Dobro došli nazad"
      opis="Vaše omiljene lokacije i dnevnik ulova su tamo gde ste ih ostavili.">
      <title>Prijava | Ribolovne lokacije</title>
      {state?.poruka && !poruka && !blokiran && <p className="uspeh" role="status">{state.poruka}</p>}
      {poruka && !blokiran && <p className="greska" role="alert">{poruka}</p>}
      {blokiran && (
        <p className="greska" role="alert">
          Previše neuspešnih pokušaja. Blokirani ste još {trajanje(preostalo)}.
        </p>
      )}
      <form onSubmit={posalji} noValidate>
        <Polje naziv="Email" type="email" autoComplete="email" value={email} greska={greske.email}
          onChange={(e) => setEmail(e.target.value)} />
        <Polje naziv="Lozinka" type="password" autoComplete="current-password" value={lozinka}
          greska={greske.lozinka} onChange={(e) => setLozinka(e.target.value)} />
        <button type="submit" disabled={salje || blokiran}>{salje ? "Prijavljivanje…" : "Prijavi se"}</button>
      </form>
      <p>Nemate nalog? <Link to="/registracija">Registrujte se</Link></p>
    </StranaNaloga>
  );
}
