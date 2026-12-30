import Ikona from "./Ikona";

/** Poruka kad korisnik još nema ništa na strani. "children" je link ka sledećem koraku. */
export default function PraznaStrana({ ikona, naslov, opis, children }) {
  return (
    <div className="prazna-strana">
      <Ikona oblik={ikona} />
      <h2>{naslov}</h2>
      <p>{opis}</p>
      {children}
    </div>
  );
}
