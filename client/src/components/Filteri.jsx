import { useState } from "react";
import { OZNAKE, razlicite, velikoSlovo } from "../utils/pretraga";

const REDOSLED_TEZINE = ["početnik", "srednji", "napredni"];
const NAZIVI_OZNAKA = { deca: "Pogodno za decu", noc: "Noćni ribolov", besplatno: "Besplatno" };
const DODATNI = ["sezona", "doba", "tezina", ...Object.keys(OZNAKE)];

function Izbor({ naziv, svi, vrednost, opcije, naPromenu }) {
  return (
    <select aria-label={naziv} className={vrednost ? "ukljucen" : undefined} value={vrednost}
      onChange={(e) => naPromenu(e.target.value)}>
      <option value="">{svi}</option>
      {opcije.map((o) => <option key={o} value={o}>{velikoSlovo(o)}</option>)}
    </select>
  );
}

export default function Filteri({ lokacije, filteri, postavi, ponisti, ukljuceni, broj }) {
  const ukljucenihDodatnih = DODATNI.filter((k) => filteri[k]).length;
  const [otvoreno, postaviOtvoreno] = useState(ukljucenihDodatnih > 0);
  const polje = (ime) => ({ vrednost: filteri[ime], naPromenu: (v) => postavi(ime, v) });
  const tezine = REDOSLED_TEZINE.filter((t) => lokacije.some((l) => l.tezina === t));
  const oznake = Object.keys(OZNAKE).filter((k) => filteri[k] || lokacije.some((l) => l[OZNAKE[k]]));

  return (
    <form className="pretraga" role="search" onSubmit={(e) => e.preventDefault()}>
      <div className="pretraga-unos">
        <input type="search" aria-label="Voda, mesto ili riba" value={filteri.q} placeholder="Voda, mesto ili riba"
          autoComplete="off" onChange={(e) => postavi("q", e.target.value)} />
        <p className="broj" role="status">{broj}</p>
      </div>
      <div className="filteri">
        <Izbor naziv="Tip vode" svi="Sve vode" opcije={razlicite(lokacije.map((l) => l.tip_vode))} {...polje("voda")} />
        <Izbor naziv="Riba" svi="Sve ribe" opcije={razlicite(lokacije.flatMap((l) => l.ciljne_ribe))} {...polje("riba")} />
        <button type="button" className="sekundarno" aria-expanded={otvoreno} aria-controls="dodatni-filteri"
          onClick={() => postaviOtvoreno(!otvoreno)}>
          Još filtera{ukljucenihDodatnih > 0 && ` (${ukljucenihDodatnih})`}
        </button>
      </div>
      <div id="dodatni-filteri" className="filteri-dodatni" hidden={!otvoreno}>
        <Izbor naziv="Sezona" svi="Cela godina" opcije={razlicite(lokacije.map((l) => l.sezona))} {...polje("sezona")} />
        <Izbor naziv="Doba dana" svi="Ceo dan" opcije={razlicite(lokacije.map((l) => l.doba_dana))} {...polje("doba")} />
        <Izbor naziv="Težina" svi="Sve težine" opcije={tezine} {...polje("tezina")} />
        {oznake.map((k) => (
          <label key={k}>
            <input type="checkbox" checked={Boolean(filteri[k])} onChange={(e) => postavi(k, e.target.checked ? "da" : "")} />
            {NAZIVI_OZNAKA[k]}
          </label>
        ))}
      </div>
      {ukljuceni && <button type="button" className="kao-link" onClick={ponisti}>Poništi pretragu i filtere</button>}
    </form>
  );
}
