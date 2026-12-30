import { useState } from "react";
import { obrisiUlov } from "../api/ulovi";
import { useAuth } from "../context/AuthContext";
import { mere } from "../utils/ulovi";
import { useAkcija } from "../utils/useAkcija";
import FormaUlova from "./FormaUlova";
import Ulov from "./Ulov";

// Dugmad za izmenu i brisanje vide se samo na ulovima prijavljenog korisnika.
export default function ListaUlova({ ulovi, osvezi, saLokacijom }) {
  const { korisnik } = useAuth();
  const [uIzmeni, postaviUIzmeni] = useState(null);
  const { zauzeto, greska, pokreni } = useAkcija();

  function obrisi(ulov) {
    if (!window.confirm(`Obrisati ulov „${ulov.vrsta}, ${mere(ulov)}“?`)) return;
    pokreni(async () => {
      await obrisiUlov(ulov.id);
      await osvezi();
    }, "Ulov nije obrisan.");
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
              <Ulov ulov={u} saLokacijom={saLokacijom}>
                {korisnik?.id === u.user_id && (
                  <div className="akcije-red">
                    <button type="button" className="sekundarno" disabled={zauzeto} aria-label={`Izmeni ulov: ${u.vrsta}`}
                      onClick={() => postaviUIzmeni(u.id)}>Izmeni</button>
                    <button type="button" className="sekundarno" disabled={zauzeto} aria-label={`Obriši ulov: ${u.vrsta}`}
                      onClick={() => obrisi(u)}>Obriši</button>
                  </div>
                )}
              </Ulov>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
