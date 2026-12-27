const vreme = (iso) => new Date(iso).toLocaleString("sr-Latn-RS");

export default function ZahteviNaCekanju({ zahtevi, naOdobri, naOdbij }) {
  return (
    <>
      <h2>Na čekanju ({zahtevi.length})</h2>
      {zahtevi.length === 0 && <p>Nema novih zahteva.</p>}
      <ul className="zahtevi">
        {zahtevi.map((z) => (
          <li key={z.id}>
            {z.nov && <span className="novo">NOVO</span>}
            <span>{z.ime}{z.email && ` (${z.email})`}, {vreme(z.datum_zahteva)}</span>
            <button type="button" onClick={() => naOdobri(z)}>Odobri</button>
            <button type="button" className="sekundarno" onClick={() => naOdbij(z)}>Odbij</button>
          </li>
        ))}
      </ul>
    </>
  );
}
