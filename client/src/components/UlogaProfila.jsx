import { useState } from "react";
import { Link } from "react-router-dom";
import { zatraziUloguAutora } from "../api/profil";
import Ikona from "./Ikona";

function Okvir({ naslov, tekst, status, children }) {
  return (
    <section className="profil-uloga">
      <Ikona oblik="autor" />
      <div>
        <h2>{naslov}</h2>
        <p>{tekst}</p>
        {status}
      </div>
      {children}
    </section>
  );
}

function ZahtevZaAutora() {
  const [poslat, setPoslat] = useState(false);
  const [greska, setGreska] = useState("");

  async function zatrazi() {
    setGreska("");
    try {
      await zatraziUloguAutora();
      setPoslat(true);
    } catch (e) {
      setGreska(e.greska || "Zahtev nije poslat.");
    }
  }

  return (
    <Okvir
      naslov="Postani autor"
      tekst="Znaš mesto gde riba radi? Kao autor objavljuješ lokacije, a svaka dobija svoje polje na karti."
      status={
        <p role="status" className={poslat ? "uspeh" : "greska"}>
          {poslat ? "Zahtev je poslat i čeka odluku administratora." : greska}
        </p>
      }
    >
      {!poslat && <button type="button" onClick={zatrazi}>Zatraži ulogu autora</button>}
    </Okvir>
  );
}

export default function UlogaProfila({ uloga }) {
  if (uloga === "autor") {
    return (
      <Okvir naslov="Tvoje lokacije" tekst="Kao autor dodaješ i menjaš mesta koja se vide na karti.">
        <Link className="dugme" to="/moje-lokacije">Moje lokacije</Link>
      </Okvir>
    );
  }
  if (uloga === "admin") {
    return (
      <Okvir naslov="Administracija" tekst="Pregled korisnika i odluke o zahtevima za ulogu autora.">
        <div className="akcije-red">
          <Link className="dugme sekundarno" to="/admin">Pregled</Link>
          <Link className="dugme sekundarno" to="/admin/korisnici">Korisnici</Link>
          <Link className="dugme" to="/admin/zahtevi">Zahtevi</Link>
        </div>
      </Okvir>
    );
  }
  return <ZahtevZaAutora />;
}
