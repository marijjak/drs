import { Link } from "react-router-dom";
import { urlSlikeLokacije } from "../api/lokacije";
import { opisVode, polje } from "../utils/karta";
import { velikoSlovo } from "../utils/pretraga";
import Ikona from "./Ikona";
import Ocena from "./Ocena";
import Sifra from "./Sifra";
import { IsecakKarte } from "./Vode";

export default function OmiljenaLokacija({ lokacija: l, zauzeto, naUklanjanje }) {
  return (
    <li className="omiljena">
      <div className="omiljena-slika">
        {l.slika ? <img src={urlSlikeLokacije(l.slika)} alt="" loading="lazy" /> : <IsecakKarte lokacija={l} sirina={48} />}
      </div>
      <div className="omiljena-opis">
        <h2><Link to={`/lokacije/${l.id}`} state={{ povratak: "/omiljene" }}>{l.naziv}</Link></h2>
        <p className="omiljena-voda"><Sifra polje={polje(l.latitude, l.longitude)} /> {opisVode(l)}</p>
        <p>{velikoSlovo(l.ciljne_ribe.join(", "))}</p>
        <p className="omiljena-dno">
          <span>{velikoSlovo(l.sezona)}, {l.doba_dana}</span>
          <Ocena prosek={l.prosecna_ocena} broj={l.broj_ocena} />
        </p>
      </div>
      <button type="button" className="omiljena-ukloni" disabled={zauzeto} title="Ukloni iz omiljenih"
        aria-label={`Ukloni iz omiljenih: ${l.naziv}`} onClick={() => naUklanjanje(l.id)}>
        <Ikona oblik="srce" />
      </button>
    </li>
  );
}
