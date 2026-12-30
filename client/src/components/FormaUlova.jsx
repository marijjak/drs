import { useState } from "react";
import { dodajUlov, izmeniUlov } from "../api/ulovi";
import { proveriUlov, uBroj } from "../utils/ulovi";
import { danas, greskeSaServera } from "../utils/validacija";
import Polje from "./Polje";

const uTekst = (broj) => (broj === undefined ? "" : String(broj).replace(".", ","));

// Bez ulova forma dodaje nov na datu lokaciju, a sa ulovom menja postojeći.
export default function FormaUlova({ idLokacije, ulov, naSacuvan, naOtkazi }) {
  const [greske, postaviGreske] = useState({});
  const [greska, postaviGresku] = useState("");
  const [zauzeto, postaviZauzeto] = useState(false);

  async function sacuvaj(dogadjaj) {
    dogadjaj.preventDefault();
    const forma = dogadjaj.currentTarget;
    const unos = Object.fromEntries(new FormData(forma));
    const slika = forma.elements.slika.files[0] ?? null;
    const poruke = proveriUlov({ ...unos, slika });
    postaviGreske(poruke);
    postaviGresku("");
    if (Object.keys(poruke).length) return;

    const podaci = {
      vrsta: unos.vrsta.trim(), tezina_kg: uBroj(unos.tezina_kg), duzina_cm: uBroj(unos.duzina_cm), datum: unos.datum,
    };
    postaviZauzeto(true);
    try {
      await (ulov ? izmeniUlov(ulov.id, podaci, slika) : dodajUlov(idLokacije, podaci, slika));
    } catch (e) {
      postaviGreske(greskeSaServera(e.greske));
      postaviGresku(e.greska || "Ulov nije sačuvan.");
      postaviZauzeto(false);
      return;
    }
    naSacuvan();
  }

  return (
    <form className="forma-ulova" noValidate onSubmit={sacuvaj} aria-label={ulov ? "Izmena ulova" : "Nov ulov"}>
      <h3>{ulov ? "Izmena ulova" : "Nov ulov"}</h3>
      {greska && <p className="greska" role="alert">{greska}</p>}
      <div className="mreza">
        <Polje naziv="Vrsta ribe" name="vrsta" required maxLength={80} greska={greske.vrsta} defaultValue={ulov?.vrsta} />
        <Polje naziv="Datum ulova" name="datum" type="date" required max={danas()} greska={greske.datum}
          defaultValue={ulov?.datum ?? danas()} />
        <Polje naziv="Težina (kg)" name="tezina_kg" inputMode="decimal" required greska={greske.tezina_kg}
          defaultValue={uTekst(ulov?.tezina_kg)} />
        <Polje naziv="Dužina (cm)" name="duzina_cm" inputMode="decimal" required greska={greske.duzina_cm}
          defaultValue={uTekst(ulov?.duzina_cm)} />
      </div>
      <Polje naziv="Slika ulova (opciono, JPG ili PNG do 2 MB)" name="slika" type="file" accept="image/png,image/jpeg"
        greska={greske.slika} pomoc={ulov?.slika ? "Ako ne izaberete novu sliku, postojeća ostaje." : undefined} />
      <div className="akcije">
        <button disabled={zauzeto}>Sačuvaj ulov</button>
        <button type="button" className="sekundarno" disabled={zauzeto} onClick={naOtkazi}>Otkaži</button>
      </div>
    </form>
  );
}
