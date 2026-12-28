import { ispisiBroj } from "../utils/broj";
import { brojOcena } from "../utils/pretraga";

export default function Ocena({ prosek, broj }) {
  if (!broj) return null;
  return (
    <span className="ocena">
      <span className="samo-citac">Prosečna ocena: </span>
      <span className="zvezda" aria-hidden="true">★ </span>
      {ispisiBroj(prosek, 2)} ({brojOcena(broj)})
    </span>
  );
}
