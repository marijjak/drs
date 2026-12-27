import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { mojeLokacije, omiljeneLokacije, urlSlikeLokacije } from "../api/lokacije";
import { mojiUlovi } from "../api/ulovi";
import { opisVode } from "../utils/karta";
import { velikoSlovo } from "../utils/pretraga";
import { datumUlova, mere, najcescaVrsta, najveciUlov, tezina } from "../utils/ulovi";
import Ikona from "./Ikona";
import { CrtezVoda, IsecakKarte } from "./Vode";

const NA_PROFILU = 3;
const POVRATAK = { povratak: "/profil" };

function Broj({ naziv, vrednost, opis }) {
  return <div><dt>{naziv}</dt><dd>{vrednost}{opis && <small>{opis}</small>}</dd></div>;
}

function Brojevi({ ulovi, omiljene, lokacije }) {
  const najveci = najveciUlov(ulovi);
  return (
    <dl className="profil-brojevi">
      <Broj naziv="Zabeleženi ulovi" vrednost={ulovi.length} opis={ulovi.length > 0 && `najčešće ${najcescaVrsta(ulovi)}`} />
      <Broj naziv="Najveći ulov" vrednost={najveci ? tezina(najveci) : "–"} opis={najveci?.vrsta} />
      <Broj naziv="Omiljena mesta" vrednost={omiljene.length} />
      {lokacije && <Broj naziv="Objavljene lokacije" vrednost={lokacije.length} />}
    </dl>
  );
}

function PoslednjiUlovi({ ulovi }) {
  return (
    <section>
      <div className="profil-naslov">
        <h2>Poslednji ulovi</h2>
        {ulovi.length > 0 && <Link to="/moji-ulovi">Svi ulovi</Link>}
      </div>
      {ulovi.length === 0 && (
        <p className="profil-prazno">Još nemate zabeleženih ulova. <Link to="/">Izaberite lokaciju</Link> i zabeležite prvi.</p>
      )}
      <ul className="profil-ulovi">
        {ulovi.slice(0, NA_PROFILU).map((u) => (
          <li key={u.id}>
            {u.slika ? <img src={urlSlikeLokacije(u.slika)} alt="" /> : <span className="bez-slike"><Ikona oblik="riba" /></span>}
            <div>
              <h3>{velikoSlovo(u.vrsta)}</h3>
              <p><Link to={`/lokacije/${u.location_id}`} state={POVRATAK}>{u.lokacija}</Link></p>
            </div>
            <p className="profil-mere"><strong>{mere(u)}</strong>{datumUlova(u.datum)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OmiljenaMesta({ lokacije }) {
  return (
    <section>
      <div className="profil-naslov">
        <h2>Omiljena mesta</h2>
        {lokacije.length > 0 && <Link to="/omiljene">Sva omiljena</Link>}
      </div>
      {lokacije.length === 0 && (
        <p className="profil-prazno">Još nemate omiljenih mesta. <Link to="/">Pogledajte kartu</Link> i sačuvajte ona na koja se vraćate.</p>
      )}
      <ul className="profil-mesta">
        {lokacije.slice(0, NA_PROFILU).map((l) => (
          <li key={l.id}>
            {l.slika ? <img src={urlSlikeLokacije(l.slika)} alt="" /> : <IsecakKarte lokacija={l} sirina={40} />}
            <h3><Link to={`/lokacije/${l.id}`} state={POVRATAK}>{l.naziv}</Link></h3>
            <p>{opisVode(l)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AktivnostProfila({ autor }) {
  const [aktivnost, postaviAktivnost] = useState(null);
  const [greska, postaviGresku] = useState("");

  useEffect(() => {
    Promise.all([mojiUlovi(), omiljeneLokacije(), autor ? mojeLokacije() : null])
      .then(([ulovi, omiljene, lokacije]) => postaviAktivnost({ ulovi, omiljene, lokacije }))
      .catch((e) => postaviGresku(e.greska || "Ulovi i omiljena mesta nisu učitani. Osvežite stranicu."));
  }, [autor]);

  if (greska) return <p className="greska" role="alert">{greska}</p>;
  if (!aktivnost) return <p>Učitavanje…</p>;
  return (
    <>
      <CrtezVoda />
      <Brojevi {...aktivnost} />
      <PoslednjiUlovi ulovi={aktivnost.ulovi} />
      <OmiljenaMesta lokacije={aktivnost.omiljene} />
    </>
  );
}
