import { useEffect, useState } from "react";
import { prognozaLokacije } from "../api/lokacije";
import { velikoSlovo } from "../utils/pretraga";
import { kratakDatum, nazivDana, opisVremena, pravacVetra, predstojeciDani } from "../utils/prognoza";
import { vreme } from "../utils/vreme";

const RAZMAK = 2000;
const NAJVISE_POKUSAJA = 15;
const KATEGORIJE = { povoljni: "Povoljni uslovi", umereni: "Umereni uslovi", nepovoljni: "Nepovoljni uslovi" };

const ispisi = (broj, decimala = 0) => broj.toLocaleString("sr-Latn-RS", { maximumFractionDigits: decimala });

function Dan({ dan: d }) {
  const pravac = pravacVetra(d.vetar_pravac);
  const naziv = velikoSlovo(nazivDana(d.datum));
  return (
    <li className={`dan ${d.kategorija}`}>
      <h3>{naziv} <span>{kratakDatum(d.datum)}</span></h3>
      <p className="dan-ocena"><strong>{d.ocena}</strong> <span>od 100</span></p>
      <div className="dan-skala" aria-hidden="true"><span style={{ width: `${d.ocena}%` }} /></div>
      <p className="dan-kategorija">{KATEGORIJE[d.kategorija]}</p>
      <p className="dan-preporuka">{d.preporuka}</p>
      <dl>
        <div><dt>Vreme</dt><dd>{opisVremena(d.kod_vremena)}</dd></div>
        <div><dt>Temperatura</dt><dd>{ispisi(d.temp_min)} do {ispisi(d.temp_max)} °C</dd></div>
        <div><dt>Vetar</dt><dd>{ispisi(d.vetar_kmh)} km/h, <abbr title={`${pravac.naziv} vetar`}>{pravac.oznaka}</abbr></dd></div>
        <div><dt>Pritisak</dt><dd>{ispisi(d.pritisak_hpa)} hPa</dd></div>
        <div><dt>Padavine</dt><dd>{ispisi(d.padavine_mm, 1)} mm</dd></div>
      </dl>
    </li>
  );
}

// Prognoza se učitava odvojeno od lokacije, pa stranica radi i kad prognoza nije dostupna.
export default function Prognoza({ idLokacije }) {
  const [prognoza, postaviPrognozu] = useState(null);
  const [greska, postaviGresku] = useState("");
  const [pokusaj, postaviPokusaj] = useState(0);

  useEffect(() => {
    let aktivno = true;
    let tajmer;

    // Dok server računa ocene vraća "u_obradi", pa se ponovo pita na 2 sekunde.
    async function pitaj(preostalo) {
      try {
        const odgovor = await prognozaLokacije(idLokacije);
        if (!aktivno) return;
        if (odgovor.dani) postaviPrognozu(odgovor);
        else if (preostalo > 1) tajmer = setTimeout(() => pitaj(preostalo - 1), RAZMAK);
        else postaviGresku("Prognoza se još priprema. Pokušajte ponovo za minut.");
      } catch (e) {
        if (aktivno) postaviGresku(e.greska || "Prognoza trenutno nije dostupna.");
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
  const poruka = greska || (prognoza && !dani.length ? "Prognoza trenutno nije dostupna." : "");

  return (
    <section className="prognoza" aria-labelledby="naslov-prognoze">
      <h2 id="naslov-prognoze">Prognoza za ribolov</h2>
      {!prognoza && !greska && <p className="pomoc" role="status">Računamo ocene za narednih 5 dana…</p>}
      {poruka && (
        <div className="prognoza-nedostupna">
          <p role="status">{poruka}</p>
          <button type="button" className="sekundarno" onClick={() => postaviPokusaj((n) => n + 1)}>Pokušaj ponovo</button>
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
          <ol className="dani">{dani.map((d) => <Dan key={d.datum} dan={d} />)}</ol>
          <p className="pomoc">
            Ocena se računa iz pritiska, vetra, temperature i padavina. Podaci: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
          </p>
        </>
      )}
    </section>
  );
}
