import { Link } from "react-router-dom";
import { urlSlikeLokacije } from "../api/lokacije";
import { velikoSlovo } from "../utils/pretraga";
import { datumUlova, duzina, tezina } from "../utils/ulovi";
import Ikona from "./Ikona";

// "children" su dugmad, ako ih ima.
export default function Ulov({ ulov: u, saLokacijom, children }) {
  return (
    <div className="ulov">
      {u.slika
        ? <img src={urlSlikeLokacije(u.slika)} alt={`Ulov: ${u.vrsta}`} loading="lazy" />
        : <span className="bez-slike"><Ikona oblik="riba" /></span>}
      <div className="ulov-podaci">
        <h3>{velikoSlovo(u.vrsta)}</h3>
        <p>
          {saLokacijom
            ? <Link to={`/lokacije/${u.location_id}`} state={{ povratak: "/moji-ulovi" }}>{u.lokacija}</Link>
            : u.korisnik}
        </p>
        <p className="pomoc">{datumUlova(u.datum)}</p>
      </div>
      <p className="ulov-mere"><strong>{tezina(u)}</strong> {duzina(u)}</p>
      {children}
    </div>
  );
}
