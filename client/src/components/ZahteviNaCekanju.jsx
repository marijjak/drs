import { vreme } from "../utils/vreme";

export default function ZahteviNaCekanju({ zahtevi, naOdobri, naOdbij }) {
  return (
    <section>
      <h2>Na čekanju ({zahtevi.length})</h2>
      {zahtevi.length === 0 && <p className="pomoc">Nema zahteva koji čekaju odluku. Novi se pojavljuju ovde čim stignu.</p>}
      <ul className="zahtevi">
        {zahtevi.map((z) => (
          <li key={z.id}>
            <div className="zahtev-osoba">
              <strong>{z.ime}</strong>
              {z.nov && <span className="novo">NOVO</span>}
              <span>{z.email}</span>
            </div>
            <time dateTime={z.datum_zahteva}>{vreme(z.datum_zahteva)}</time>
            <div className="akcije-red">
              <button type="button" onClick={() => naOdobri(z)}>Odobri</button>
              <button type="button" className="sekundarno" onClick={() => naOdbij(z)}>Odbij</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
