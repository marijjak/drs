export default function Sifra({ polje }) {
  if (!polje) return <span className="sifra prazna" />;
  return (
    <span className="sifra">
      <span className="samo-citac">Polje </span>
      <span>{polje[0]}</span><span>{polje[1]}</span>
    </span>
  );
}
