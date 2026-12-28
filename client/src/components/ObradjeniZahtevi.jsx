import { vreme } from "../utils/vreme";

const STATUSI = { odobren: "Odobren", odbijen: "Odbijen" };

export default function ObradjeniZahtevi({ zahtevi }) {
  return (
    <section>
      <h2>Obrađeni</h2>
      {zahtevi.length === 0 && <p className="pomoc">Još nijedan zahtev nije obrađen.</p>}
      <ul className="zahtevi">
        {zahtevi.map((z) => (
          <li key={z.id}>
            <div className="zahtev-osoba">
              <strong>{z.ime}</strong>
              <span>{z.email}</span>
              {z.razlog_odbijanja && <p>Razlog: {z.razlog_odbijanja}</p>}
            </div>
            {z.datum_odluke && <time dateTime={z.datum_odluke}>{vreme(z.datum_odluke)}</time>}
            <span className={`status ${z.status}`}>{STATUSI[z.status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
