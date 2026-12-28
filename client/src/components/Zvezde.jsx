import { useState } from "react";

const OCENE = [1, 2, 3, 4, 5];

export default function Zvezde({ ocena, zauzeto, naOcenu }) {
  const [prelaz, postaviPrelaz] = useState(0);
  return (
    <div role="group" aria-label="Vaša ocena" className="zvezde" onMouseLeave={() => postaviPrelaz(0)}>
      {OCENE.map((n) => (
        <button key={n} type="button" disabled={zauzeto} aria-label={`Ocena ${n}`} aria-pressed={ocena === n}
          className={n <= (prelaz || ocena || 0) ? "puna" : undefined}
          onMouseEnter={() => postaviPrelaz(n)} onClick={() => naOcenu(n)}>
          ★
        </button>
      ))}
      <span className="pomoc">{ocena ? `Vaša ocena: ${ocena}` : "Ocenite lokaciju"}</span>
    </div>
  );
}
