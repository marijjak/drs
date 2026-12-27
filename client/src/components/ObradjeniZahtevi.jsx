export default function ObradjeniZahtevi({ zahtevi }) {
  return (
    <>
      <h2>Obrađeni</h2>
      {zahtevi.length === 0 && <p>Nema obrađenih zahteva.</p>}
      <ul className="zahtevi">
        {zahtevi.map((z) => (
          <li key={z.id}>{z.ime}: {z.status}{z.razlog_odbijanja && ` (razlog: ${z.razlog_odbijanja})`}</li>
        ))}
      </ul>
    </>
  );
}
