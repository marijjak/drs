import { useState } from "react";
import { izmeniProfil } from "../api/profil";
import { danas, greskeSaServera, proveriLicnePodatke } from "../utils/validacija";
import FotografijaProfila from "./FotografijaProfila";
import Ikona from "./Ikona";
import Polje from "./Polje";
import ZaglavljeProfila from "./ZaglavljeProfila";

// Samo polja koja smeju da se menjaju. Server odbija ostala (id, uloga, slika) sa 400.
const POLJA = ["ime", "prezime", "email", "datum_rodjenja", "pol", "drzava", "ulica", "broj"];

export default function FormaProfila({ profil, naSliku, naSacuvan, naOtkazi }) {
  const [forma, setForma] = useState(() => Object.fromEntries(POLJA.map((ime) => [ime, profil[ime]])));
  const [greske, setGreske] = useState({});
  const [greska, setGreska] = useState("");
  const [cuva, setCuva] = useState(false);

  const polje = (ime) => ({
    value: forma[ime],
    greska: greske[ime],
    onChange: (e) => setForma({ ...forma, [ime]: e.target.value }),
  });

  async function sacuvaj(e) {
    e.preventDefault();
    const poruke = proveriLicnePodatke(forma);
    setGreske(poruke);
    setGreska("");
    if (Object.keys(poruke).length) return;
    setCuva(true);
    try {
      naSacuvan(await izmeniProfil(forma));
    } catch (err) {
      setGreske(greskeSaServera(err.greske));
      setGreska(err.greska || "Podaci nisu sačuvani. Proverite označena polja.");
      setCuva(false);
    }
  }

  return (
    <form className="profil" onSubmit={sacuvaj} noValidate>
      <title>Izmena profila | Ribolovne lokacije</title>
      <ZaglavljeProfila profil={profil}>
        <div className="profil-ime">
          <h1 className="samo-citac">Izmena profila</h1>
          <div className="mreza">
            <Polje naziv="Ime" {...polje("ime")} />
            <Polje naziv="Prezime" {...polje("prezime")} />
          </div>
        </div>
        <div className="profil-akcije">
          <button type="submit" disabled={cuva}>{cuva ? "Čuvam…" : "Sačuvaj podatke"}</button>
          <button type="button" className="sekundarno" onClick={naOtkazi}>Otkaži</button>
        </div>
        <FotografijaProfila naPromenu={naSliku} />
      </ZaglavljeProfila>
      {greska && <p className="greska" role="alert">{greska}</p>}
      <div className="profil-podaci profil-forma">
        <section>
          <h2><Ikona oblik="osoba" />Lični podaci</h2>
          <Polje naziv="Datum rođenja" type="date" max={danas()} {...polje("datum_rodjenja")} />
          <Polje naziv="Pol" {...polje("pol")}>
            <option value="">Izaberite</option>
            <option value="muski">Muški</option>
            <option value="zenski">Ženski</option>
          </Polje>
        </section>
        <section>
          <h2><Ikona oblik="kontakt" />Kontakt i adresa</h2>
          <Polje naziv="Email" type="email" {...polje("email")} />
          <Polje naziv="Država" {...polje("drzava")} />
          <div className="profil-adresa">
            <Polje naziv="Ulica" {...polje("ulica")} />
            <Polje naziv="Broj" {...polje("broj")} />
          </div>
        </section>
      </div>
    </form>
  );
}
