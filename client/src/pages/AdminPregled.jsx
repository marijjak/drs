import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { statistika, zahteviZaUlogu } from "../api/admin";
import Izvestaj from "../components/Izvestaj";
import { vreme } from "../utils/vreme";

const BROJEVI = [
  ["korisnici", "Ukupno korisnika"],
  ["autori", "Autori"],
  ["ribolovci", "Ribolovci"],
  ["lokacije", "Lokacije"],
];
const NA_PREGLEDU = 4;

function ZahteviUkratko({ zahtevi }) {
  return (
    <section>
      <div className="profil-naslov">
        <h2>Zahtevi na čekanju</h2>
        <Link to="/admin/zahtevi">Svi zahtevi</Link>
      </div>
      {zahtevi.length === 0 && <p className="pomoc">Nema zahteva koji čekaju odluku.</p>}
      <ul className="zahtevi">
        {zahtevi.slice(0, NA_PREGLEDU).map((z) => (
          <li key={z.id}>
            <div className="zahtev-osoba"><strong>{z.ime}</strong><span>{z.email}</span></div>
            <time dateTime={z.datum_zahteva}>{vreme(z.datum_zahteva)}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminPregled() {
  const [podaci, setPodaci] = useState(null);
  const [greska, setGreska] = useState("");

  useEffect(() => {
    Promise.all([statistika(), zahteviZaUlogu()])
      .then(([brojevi, zahtevi]) => setPodaci({ brojevi, naCekanju: zahtevi.filter((z) => z.status === "na_cekanju") }))
      .catch((e) => setGreska(e.greska || "Statistika nije učitana. Osvežite stranicu."));
  }, []);

  return (
    <div className="admin">
      <title>Pregled platforme | Ribolovne lokacije</title>
      <h1>Pregled platforme</h1>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!podaci && !greska && <p>Učitavanje…</p>}
      {podaci && (
        <dl className="brojevi">
          {BROJEVI.map(([kljuc, naziv]) => (
            <div key={kljuc}>
              <dt>{naziv}</dt>
              <dd>{podaci.brojevi[kljuc]}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="admin-kolone">
        {podaci && <ZahteviUkratko zahtevi={podaci.naCekanju} />}
        <Izvestaj />
      </div>
    </div>
  );
}
