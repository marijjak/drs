import { ispisiBroj } from "../utils/broj";
import { velikoSlovo } from "../utils/pretraga";
import { kratakDatum, nazivDana, opisVremena, pravacVetra } from "../utils/prognoza";
import IkonaVremena from "./IkonaVremena";

const KATEGORIJE = { povoljni: "Povoljni uslovi", umereni: "Umereni uslovi", nepovoljni: "Nepovoljni uslovi" };

export default function DanPrognoze({ dan: d }) {
  const pravac = pravacVetra(d.vetar_pravac);
  const naziv = velikoSlovo(nazivDana(d.datum));
  return (
    <li className={`dan ${d.kategorija}`}>
      <div className="dan-vrh">
        <h3>{naziv} <span>{kratakDatum(d.datum)}</span></h3>
        <IkonaVremena kod={d.kod_vremena} />
      </div>
      <p className="dan-ocena"><strong>{d.ocena}</strong> <span>od 100</span></p>
      <div className="dan-skala" aria-hidden="true"><span style={{ width: `${d.ocena}%` }} /></div>
      <p className="dan-kategorija">{KATEGORIJE[d.kategorija]}</p>
      <p className="dan-preporuka">{d.preporuka}</p>
      <dl>
        <div><dt>Vreme</dt><dd>{opisVremena(d.kod_vremena)}</dd></div>
        <div><dt>Temperatura</dt><dd>{ispisiBroj(d.temp_min)} do {ispisiBroj(d.temp_max)} °C</dd></div>
        <div><dt>Vetar</dt><dd>{ispisiBroj(d.vetar_kmh)} km/h, <abbr title={`${pravac.naziv} vetar`}>{pravac.oznaka}</abbr></dd></div>
        <div><dt>Pritisak</dt><dd>{ispisiBroj(d.pritisak_hpa)} hPa</dd></div>
        <div><dt>Padavine</dt><dd>{ispisiBroj(d.padavine_mm, 1)} mm</dd></div>
      </dl>
    </li>
  );
}
