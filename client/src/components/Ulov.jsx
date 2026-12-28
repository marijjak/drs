import { Link } from "react-router-dom";
import { urlSlikeLokacije } from "../api/lokacije";
import { velikoSlovo } from "../utils/pretraga";
import { datumUlova, mere } from "../utils/ulovi";

// "children" su dugmad, ako ih ima.
export default function Ulov({ ulov: u, saLokacijom, children }) {
  return (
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
      {children}
    </div>
  );
}
