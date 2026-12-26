import { urlSlike } from "../api/profil";
import vode from "../podaci/vode.json";

function Vodotoci() {
  return (
    <svg className="profil-vode" viewBox="0 -10 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {vode.reke.map((r) => <path key={r.naziv} className={r.vrsta} d={r.d} strokeWidth={r.debljina} />)}
      {vode.jezera.map((j) => <path key={j.naziv} className="jezero" d={j.d} />)}
    </svg>
  );
}

function Avatar({ profil }) {
  if (profil.slika) return <img className="profil-avatar" src={urlSlike(profil.slika)} alt="" />;
  return <span className="profil-avatar prazan" aria-hidden="true">{profil.ime[0]}{profil.prezime[0]}</span>;
}

export default function ZaglavljeProfila({ profil, children }) {
  return (
    <header className="profil-vrh">
      <Vodotoci />
      <Avatar profil={profil} />
      {children}
    </header>
  );
}
