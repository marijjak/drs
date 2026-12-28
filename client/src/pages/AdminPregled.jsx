import { Link } from "react-router-dom";
import { statistika, zahteviZaUlogu } from "../api/admin";
import Izvestaj from "../components/Izvestaj";
import StanjeUcitavanja from "../components/StanjeUcitavanja";
import { useUcitavanje } from "../utils/useUcitavanje";
import { vreme } from "../utils/vreme";

const BROJEVI = [
  ["korisnici", "Ukupno korisnika"],
  ["autori", "Autori"],
  ["ribolovci", "Ribolovci"],
  ["lokacije", "Lokacije"],
];
const NA_PREGLEDU = 4;

function Brojevi() {
  const { podaci: brojevi, greska } = useUcitavanje(statistika, "Statistika nije učitana. Osvežite stranicu.");
  if (!brojevi) return <StanjeUcitavanja greska={greska} />;
  return (
    <dl className="brojevi">
      {BROJEVI.map(([kljuc, naziv]) => (
        <div key={kljuc}>
          <dt>{naziv}</dt>
          <dd>{brojevi[kljuc]}</dd>
        </div>
      ))}
    </dl>
  );
}

function ZahteviUkratko() {
  const { podaci: zahtevi, greska } = useUcitavanje(zahteviZaUlogu, "Zahtevi nisu učitani. Osvežite stranicu.");
  const naCekanju = zahtevi?.filter((z) => z.status === "na_cekanju");
  return (
    <section>
      <div className="profil-naslov">
        <h2>Zahtevi na čekanju</h2>
        <Link to="/admin/zahtevi">Svi zahtevi</Link>
      </div>
      <StanjeUcitavanja podaci={zahtevi} greska={greska} />
      {naCekanju?.length === 0 && <p className="pomoc">Nema zahteva koji čekaju odluku.</p>}
      <ul className="zahtevi">
        {naCekanju?.slice(0, NA_PREGLEDU).map((z) => (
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
  return (
    <div className="admin">
      <title>Pregled platforme | Ribolovne lokacije</title>
      <h1>Pregled platforme</h1>
      <Brojevi />
      <div className="admin-kolone">
        <ZahteviUkratko />
        <Izvestaj />
      </div>
    </div>
  );
}
