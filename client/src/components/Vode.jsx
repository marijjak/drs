import vode from "../podaci/vode.json";
import { tacka } from "../utils/karta";

// Linije oko vode, od najšire ka najužoj, kao dubine na hidrografskim kartama.
const POJASEVI = [30, 29.2, 20, 19.1, 11.5, 10.5];
const SIRINA_POJASA = { glavna: 1, pritoka: 0.42, kanal: 0 };

/** Crtež svih voda. Stoji jednom na stranici, a karta i isečci ga prikazuju preko #vode. */
export function CrtezVoda() {
  return (
    <svg className="crtez-voda" aria-hidden="true">
      <defs>
        <g id="vode">
          {POJASEVI.map((pojas, i) => (
            <g key={pojas} className={`pojas pojas-${i}`}>
              {vode.reke.filter((r) => SIRINA_POJASA[r.vrsta]).map((r) => (
                <path key={r.naziv} d={r.d} strokeWidth={pojas * SIRINA_POJASA[r.vrsta]} />
              ))}
              {vode.jezera.map((j) => <path key={j.naziv} d={j.d} strokeWidth={pojas * 0.6} />)}
            </g>
          ))}
          {vode.reke.map((r) => <path key={r.naziv} className={`tok ${r.vrsta}`} d={r.d} strokeWidth={r.debljina} />)}
          {vode.jezera.map((j) => <path key={j.naziv} className="jezero" d={j.d} />)}
        </g>
      </defs>
    </svg>
  );
}

/** Mali isečak karte oko lokacije, za lokacije koje nemaju sliku. */
export function IsecakKarte({ lokacija, className = "", sirina = 24 }) {
  const { x, y } = tacka(lokacija.latitude, lokacija.longitude);
  return (
    <svg className={`isecak ${className}`} viewBox={`${x - sirina / 2} ${y - sirina / 2} ${sirina} ${sirina}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <use href="#vode" />
      <circle cx={x} cy={y} r={sirina / 15} />
    </svg>
  );
}
