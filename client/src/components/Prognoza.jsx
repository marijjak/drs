import { usePrognoza } from "../utils/usePrognoza";
import { vreme } from "../utils/vreme";
import DanPrognoze from "./DanPrognoze";

// Prognoza se učitava odvojeno od lokacije, pa stranica radi i kad prognoza nije dostupna.
export default function Prognoza({ idLokacije }) {
  const { prognoza, dani, ucitava, poruka, pokusajPonovo } = usePrognoza(idLokacije);

  return (
    <section className="prognoza" aria-labelledby="naslov-prognoze">
      <h2 id="naslov-prognoze">Prognoza za ribolov</h2>
      {ucitava && <p className="pomoc" role="status">Računamo ocene za narednih 5 dana…</p>}
      {poruka && (
        <div className="prognoza-nedostupna">
          <p role="status">{poruka}</p>
          <button type="button" className="sekundarno" onClick={pokusajPonovo}>Pokušaj ponovo</button>
        </div>
      )}
      {dani.length > 0 && (
        <>
          {prognoza.zastarelo && (
            <p className="savet" role="status">
              <span>Preuzeto {vreme(prognoza.preuzeto)}</span>
              {prognoza.napomena}
            </p>
          )}
          <ol className="dani">{dani.map((d) => <DanPrognoze key={d.datum} dan={d} />)}</ol>
          <p className="pomoc">
            Ocena se računa iz pritiska, vetra, temperature i padavina. Podaci: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </p>
        </>
      )}
    </section>
  );
}
