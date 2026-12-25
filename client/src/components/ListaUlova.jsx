import { useState } from "react";
import { Link } from "react-router-dom";
import { urlSlikeLokacije } from "../api/lokacije";
import { obrisiUlov } from "../api/ulovi";
import { useAuth } from "../context/AuthContext";
import { velikoSlovo } from "../utils/pretraga";
import { datumUlova, mere } from "../utils/ulovi";
import FormaUlova from "./FormaUlova";

// Dugmad za izmenu i brisanje vide se samo na ulovima prijavljenog korisnika.
export default function ListaUlova({ ulovi, osvezi, saLokacijom }) {
  const { korisnik } = useAuth();
  const [uIzmeni, postaviUIzmeni] = useState(null);
  const [zauzeto, postaviZauzeto] = useState(false);
  const [greska, postaviGresku] = useState("");

  async function obrisi(ulov) {
    if (!window.confirm(`Obrisati ulov „${ulov.vrsta}, ${mere(ulov)}“?`)) return;
    postaviZauzeto(true);
    postaviGresku("");
    try {
      await obrisiUlov(ulov.id);
      await osvezi();
    } catch (e) {
      postaviGresku(e.greska || "Ulov nije obrisan.");
    } finally {
      postaviZauzeto(false);
    }
  }

  function sacuvan() {
    postaviUIzmeni(null);
    osvezi();
  }

  return (
    <>
      {greska && <p className="greska" role="alert">{greska}</p>}
      <ul className="ulovi">
        {ulovi.map((u) => (
          <li key={u.id}>
            {uIzmeni === u.id ? (
              <FormaUlova ulov={u} naSacuvan={sacuvan} naOtkazi={() => postaviUIzmeni(null)} />
            ) : (
              <div className="ulov">
                {u.slika && <img src={urlSlikeLokacije(u.slika)} alt={`Ulov: ${u.vrsta}`} loading="lazy" />}
                <div className="ulov-podaci">
                  <h3>{velikoSlovo(u.vrsta)}</h3>
                  <p className="ulov-mere">{mere(u)}</p>
                  <p className="pomoc">
                    {saLokacijom
                      ? <Link to={`/lokacije/${u.location_id}`} state={{ povratak: "/moji-ulovi" }}>{u.lokacija}</Link>
                      : u.korisnik}
                    {" · "}{datumUlova(u.datum)}
                  </p>
                </div>
                {korisnik?.id === u.user_id && (
                  <div className="akcije-red">
                    <button type="button" className="sekundarno" disabled={zauzeto} aria-label={`Izmeni ulov: ${u.vrsta}`}
                      onClick={() => postaviUIzmeni(u.id)}>Izmeni</button>
                    <button type="button" className="sekundarno" disabled={zauzeto} aria-label={`Obriši ulov: ${u.vrsta}`}
                      onClick={() => obrisi(u)}>Obriši</button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
