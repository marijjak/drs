import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { posaljiZahtev } from "../api/klijent";
import Ocena from "./Ocena";

export default function Popularne({ linkDo, skriveno }) {
  const [lista, postavi] = useState(null);
  useEffect(() => {
    let aktivno = true;
    posaljiZahtev("GET", "/api/locations/popular")
      .then(({ lokacije }) => aktivno && postavi(lokacije))
      .catch(() => aktivno && postavi(null));
    return () => { aktivno = false; };
  }, []);

  if (skriveno || !lista) return null;
  return (
    <section className="popularne">
      <h2>Najpopularnije lokacije</h2>
      {!lista.length ? <p>Ovde će se pojaviti prva ocenjena ili omiljena mesta.</p> : (
        <ol>
          {lista.map(l => (
            <li key={l.id}>
              <Link {...linkDo(l)}>{l.naziv}</Link>
              <Ocena prosek={l.prosecna_ocena} broj={l.broj_ocena} />
              <span aria-label="Broj dodavanja u omiljene">♥ {l.broj_omiljenih}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
