import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { jednaLokacija } from "../api/lokacije";
import { useAuth } from "../context/AuthContext";
import { velikoSlovo } from "../utils/pretraga";
import { datumUlova, mere } from "../utils/ulovi";
import FormaUlova from "./FormaUlova";
import ListaUlova from "./ListaUlova";
import { DOGADJAJ_NOV_ULOV } from "./Obavestenja";

export default function UloviLokacije({ lokacija: l, naPromenu }) {
  const { korisnik, ucitava } = useAuth();
  const [dodaje, postaviDodaje] = useState(false);
  const [greska, postaviGresku] = useState("");
  const { ulovi = [], rekordni_ulov: rekord } = l;

  // Server bira rekord i redosled, pa se posle svake promene ulovi ponovo preuzimaju.
  async function osvezi() {
    postaviGresku("");
    try {
      const nova = await jednaLokacija(l.id);
      naPromenu(l.id, { ulovi: nova.ulovi, rekordni_ulov: nova.rekordni_ulov });
    } catch {
      postaviGresku("Lista ulova nije osvežena. Osvežite stranicu.");
    }
  }

  useEffect(() => {
    const naNovUlov = ({ detail }) => detail.location_id === l.id && osvezi();
    window.addEventListener(DOGADJAJ_NOV_ULOV, naNovUlov);
    return () => window.removeEventListener(DOGADJAJ_NOV_ULOV, naNovUlov);
  });

  function sacuvan() {
    postaviDodaje(false);
    osvezi();
  }

  return (
    <section className="lokacija-ulovi" aria-labelledby="naslov-ulova">
      <div className="lokacija-ulovi-vrh">
        <h2 id="naslov-ulova">Dnevnik ulova</h2>
        {["ribolovac", "autor"].includes(korisnik?.uloga) && !dodaje && (
          <button type="button" onClick={() => postaviDodaje(true)}>Zabeleži ulov</button>
        )}
      </div>
      {!korisnik && !ucitava && (
        <p><Link to="/prijava" state={{ odakle: `/lokacije/${l.id}` }}>Prijavite se</Link> da zabeležite svoj ulov.</p>
      )}
      {dodaje && <FormaUlova idLokacije={l.id} naSacuvan={sacuvan} naOtkazi={() => postaviDodaje(false)} />}
      {greska && <p className="greska" role="alert">{greska}</p>}
      {rekord && (
        <p className="savet rekord">
          <span>Rekordni ulov</span>
          <strong>{velikoSlovo(rekord.vrsta)}, {mere(rekord)}</strong>
          <span>{rekord.korisnik} · {datumUlova(rekord.datum)}</span>
        </p>
      )}
      {ulovi.length ? <ListaUlova ulovi={ulovi} osvezi={osvezi} /> : <p className="pomoc">Na ovoj lokaciji još nema zabeleženih ulova.</p>}
    </section>
  );
}
