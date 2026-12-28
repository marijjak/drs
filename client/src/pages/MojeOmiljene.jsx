import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { omiljeneLokacije, ukloniOmiljenu, urlSlikeLokacije } from "../api/lokacije";
import Ocena from "../components/Ocena";
import { opisVode } from "../utils/karta";
import { velikoSlovo } from "../utils/pretraga";
import { useAkcija } from "../utils/useAkcija";

export default function MojeOmiljene() {
  const [lista, postaviListu] = useState(null);
  const [greskaUcitavanja, postaviGreskuUcitavanja] = useState("");
  const { zauzeto, greska: greskaUklanjanja, pokreni } = useAkcija();
  const greska = greskaUklanjanja || greskaUcitavanja;

  useEffect(() => {
    omiljeneLokacije()
      .then(postaviListu)
      .catch((e) => postaviGreskuUcitavanja(e.greska || "Omiljene lokacije nisu učitane."));
  }, []);

  const ukloni = (id) => pokreni(async () => {
    await ukloniOmiljenu(id);
    postaviListu((stara) => stara.filter((l) => l.id !== id));
  }, "Lokacija nije uklonjena.");

  return (
    <section className="kartica lokacije">
      <title>Moje omiljene | Ribolovne lokacije</title>
      <h1>Moje omiljene</h1>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!lista && !greska && <p>Učitavanje…</p>}
      {lista?.length === 0 && (
        <p>Još nemate omiljenih lokacija. <Link to="/">Pogledajte sve lokacije</Link></p>
      )}
      {lista?.map((l) => (
        <article key={l.id}>
          {l.slika && <img src={urlSlikeLokacije(l.slika)} alt={l.naziv} />}
          <h2><Link to={`/lokacije/${l.id}`} state={{ povratak: "/omiljene" }}>{l.naziv}</Link></h2>
          <p className="pomoc">{opisVode(l)}</p>
          <p>{velikoSlovo(l.ciljne_ribe.join(", "))}</p>
          <p><Ocena prosek={l.prosecna_ocena} broj={l.broj_ocena} /></p>
          <div className="akcije">
            <button type="button" className="sekundarno" disabled={zauzeto} aria-label={`Ukloni iz omiljenih: ${l.naziv}`}
              onClick={() => ukloni(l.id)}>
              Ukloni iz omiljenih
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
