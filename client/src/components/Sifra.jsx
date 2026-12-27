/** Oznaka polja na karti, na primer D3: kolona D i red 3. */
export default function Sifra({ polje }) {
  if (!polje) return null;
  return <span className="sifra"><span className="samo-citac">Polje </span>{polje}</span>;
}
