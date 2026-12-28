import { urlSlike } from "../api/profil";

export default function Avatar({ osoba, className = "" }) {
  if (osoba.slika) return <img className={`avatar ${className}`} src={urlSlike(osoba.slika)} alt="" />;
  return <span className={`avatar ${className}`} aria-hidden="true">{osoba.ime[0]}{osoba.prezime[0]}</span>;
}
