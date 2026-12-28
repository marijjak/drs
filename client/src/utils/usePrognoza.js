import { useEffect, useState } from "react";
import { prognozaLokacije } from "../api/lokacije";
import { predstojeciDani } from "./prognoza";

const RAZMAK = 2000;
const NAJVISE_POKUSAJA = 15;
const NEDOSTUPNA = "Prognoza trenutno nije dostupna.";

// Dok server računa ocene vraća "u_obradi", pa se ponovo pita na 2 sekunde.
export function usePrognoza(idLokacije) {
  const [prognoza, postaviPrognozu] = useState(null);
  const [greska, postaviGresku] = useState("");
  const [pokusaj, postaviPokusaj] = useState(0);

  useEffect(() => {
    let aktivno = true;
    let tajmer;

    async function pitaj(preostalo) {
      try {
        const odgovor = await prognozaLokacije(idLokacije);
        if (!aktivno) return;
        if (odgovor.dani) postaviPrognozu(odgovor);
        else if (preostalo > 1) tajmer = setTimeout(() => pitaj(preostalo - 1), RAZMAK);
        else postaviGresku("Prognoza se još priprema. Pokušajte ponovo za minut.");
      } catch (e) {
        if (aktivno) postaviGresku(e.greska || NEDOSTUPNA);
      }
    }

    postaviPrognozu(null);
    postaviGresku("");
    pitaj(NAJVISE_POKUSAJA);
    return () => {
      aktivno = false;
      clearTimeout(tajmer);
    };
  }, [idLokacije, pokusaj]);

  const dani = prognoza ? predstojeciDani(prognoza.dani) : [];
  return {
    prognoza,
    dani,
    ucitava: !prognoza && !greska,
    poruka: greska || (prognoza && !dani.length ? NEDOSTUPNA : ""),
    pokusajPonovo: () => postaviPokusaj((n) => n + 1),
  };
}
