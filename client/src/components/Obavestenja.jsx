import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { slusajNoveUlove } from "../api/pracenje";
import { useAuth } from "../context/AuthContext";
import { velikoSlovo } from "../utils/pretraga";
import { tezina } from "../utils/ulovi";

export const DOGADJAJ_NOV_ULOV = "nov-ulov";
const NAJVISE = 3;

// Obaveštenja uživo o ulovima na lokacijama koje korisnik prati. Vide se na svim stranicama.
export default function Obavestenja() {
  const { korisnik } = useAuth();
  const [obavestenja, postaviObavestenja] = useState([]);
  const id = korisnik?.id;

  useEffect(() => {
    if (!id) return undefined;
    const zatvori = slusajNoveUlove((ulov) => {
      postaviObavestenja((stara) => [ulov, ...stara].slice(0, NAJVISE));
      // Otvorena stranica te lokacije na ovo osvežava svoju listu ulova.
      window.dispatchEvent(new CustomEvent(DOGADJAJ_NOV_ULOV, { detail: ulov }));
    });
    return () => {
      zatvori();
      postaviObavestenja([]);
    };
  }, [id]);

  const ukloni = (ulovId) => postaviObavestenja((stara) => stara.filter((o) => o.ulov_id !== ulovId));

  return (
    <section className="obavestenja" aria-live="polite" aria-label="Obaveštenja">
      {obavestenja.map((o) => (
        <div key={o.ulov_id} className="obavestenje">
          <p>
            <span>Nov ulov na lokaciji koju pratite</span>
            <Link to={`/lokacije/${o.location_id}`} onClick={() => ukloni(o.ulov_id)}>{o.lokacija}</Link>
            <span>{o.korisnik}: {velikoSlovo(o.vrsta)}, {tezina(o)}</span>
          </p>
          <button type="button" aria-label={`Zatvori obaveštenje: ${o.lokacija}`} onClick={() => ukloni(o.ulov_id)}>×</button>
        </div>
      ))}
    </section>
  );
}
