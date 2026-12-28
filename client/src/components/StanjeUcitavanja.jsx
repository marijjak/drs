export default function StanjeUcitavanja({ podaci, greska }) {
  if (greska) return <p role="alert" className="greska">{greska}</p>;
  return podaci ? null : <p>Učitavanje…</p>;
}
