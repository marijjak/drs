import { useEffect, useState } from "react";
import { statistika } from "../api/admin";
import Izvestaj from "../components/Izvestaj";

const BROJEVI = [
  ["korisnici", "Ukupno korisnika"],
  ["autori", "Autori"],
  ["ribolovci", "Ribolovci"],
  ["lokacije", "Lokacije"],
];

export default function AdminPregled() {
  const [brojevi, setBrojevi] = useState(null);
  const [greska, setGreska] = useState("");

  useEffect(() => {
    statistika()
      .then(setBrojevi)
      .catch((e) => setGreska(e.greska || "Statistika nije učitana. Osvežite stranicu."));
  }, []);

  return (
    <section className="kartica">
      <title>Pregled platforme | Ribolovne lokacije</title>
      <h1>Pregled platforme</h1>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!brojevi && !greska && <p>Učitavanje…</p>}
      {brojevi && (
        <dl className="brojevi">
          {BROJEVI.map(([kljuc, naziv]) => (
            <div key={kljuc}>
              <dt>{naziv}</dt>
              <dd>{brojevi[kljuc]}</dd>
            </div>
          ))}
        </dl>
      )}
      <Izvestaj />
    </section>
  );
}
