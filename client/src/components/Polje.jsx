import { useId } from "react";

export default function Polje({ naziv, greska, pomoc, viseredno, children, ...ulaz }) {
  const id = useId();
  const opis = greska || pomoc ? `${id}-opis` : undefined;
  const zajednicko = { id, "aria-invalid": Boolean(greska), "aria-describedby": opis, ...ulaz };

  return (
    <div className="polje">
      <label htmlFor={id}>{naziv}</label>
      {viseredno ? <textarea {...zajednicko} /> : children ? <select {...zajednicko}>{children}</select> : <input {...zajednicko} />}
      {(greska || pomoc) && <span id={opis} className={greska ? "greska" : "pomoc"}>{greska || pomoc}</span>}
    </div>
  );
}
