import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { posaljiZahtev } from "../api/klijent";
import { urlSlikeLokacije } from "../api/lokacije";
import { ispisiBroj } from "../utils/broj";

export default function Autor() {
  const { id } = useParams();
  const [autor, postavi] = useState(null);
  const [greska, prijavi] = useState("");

  useEffect(() => {
    let aktivno = true;
    postavi(null);
    prijavi("");
    posaljiZahtev("GET", "/api/authors/" + encodeURIComponent(id))
      .then(a => aktivno && postavi(a))
      .catch(e => aktivno && prijavi(e.greska || "Profil nije učitan."));
    return () => { aktivno = false; };
  }, [id]);

  if (greska) return <p role="alert" className="stanje">{greska} <Link to="/">Nazad na kartu</Link></p>;
  if (!autor) return <p className="stanje">Učitavanje…</p>;
  const rekord = autor.najveci_ulov;
  const ime = autor.ime + " " + autor.prezime;
  return (
    <article className="autor-javni">
      <title>{ime + " | Ribolovne lokacije"}</title>
      <Link to="/">Nazad na kartu</Link>
      <header>
        {autor.slika && <img src={urlSlikeLokacije(autor.slika)} alt="" />}
        <div>
          <h1>{ime}</h1>
          <p>{autor.drzava} · Na platformi od {new Date(autor.datum_pridruzivanja).toLocaleDateString("sr-Latn-RS")}</p>
        </div>
      </header>
      <dl>
        <div><dt>Broj lokacija</dt><dd>{autor.broj_lokacija}</dd></div>
        <div><dt>Prosečna ocena</dt><dd>{autor.prosecna_ocena == null ? "Bez ocena" : ispisiBroj(autor.prosecna_ocena, 2)}</dd></div>
        <div><dt>Najveći ulov</dt><dd>{rekord ? rekord.vrsta + " · " + ispisiBroj(rekord.tezina_kg, 3) + " kg" : "Bez ulova"}</dd></div>
      </dl>
      <h2>Objavljene lokacije</h2>
      {!autor.lokacije.length && <p>Još nema objavljenih lokacija.</p>}
      {autor.lokacije.map(l => (
        <Link className="autor-mesto" key={l.id} to={"/lokacije/" + l.id}>
          {l.naziv} <span>{l.tip_vode} →</span>
        </Link>
      ))}
    </article>
  );
}
