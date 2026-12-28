import { useId, useState } from "react";

function Lozinka(ulaz) {
  const [vidljiva, postaviVidljivu] = useState(false);
  return (
    <span className="polje-lozinka">
      <input {...ulaz} type={vidljiva ? "text" : "password"} />
      <button type="button" aria-label={vidljiva ? "Sakrij unos" : "Prikaži unos"} onClick={() => postaviVidljivu(!vidljiva)}>
        {vidljiva ? "Sakrij" : "Prikaži"}
      </button>
    </span>
  );
}

export default function Polje({ naziv, greska, pomoc, viseredno, children, ...ulaz }) {
  const id = useId();
  const opis = greska || pomoc ? `${id}-opis` : undefined;
  const zajednicko = { id, "aria-invalid": Boolean(greska), "aria-describedby": opis, ...ulaz };

  function unos() {
    if (viseredno) return <textarea {...zajednicko} />;
    if (children) return <select {...zajednicko}>{children}</select>;
    if (ulaz.type === "password") return <Lozinka {...zajednicko} />;
    return <input {...zajednicko} />;
  }

  return (
    <div className="polje">
      <label htmlFor={id}>{naziv}</label>
      {unos()}
      {(greska || pomoc) && <span id={opis} className={greska ? "greska" : "pomoc"}>{greska || pomoc}</span>}
    </div>
  );
}
