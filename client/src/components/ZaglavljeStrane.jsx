/** Slika preko cele širine sa naslovom, kao na strani lokacije i na profilu. */
export default function ZaglavljeStrane({ slika, naslov, opis }) {
  return (
    <header className="strana-vrh">
      <img src={slika} alt="" />
      <div className="strana-naslov">
        <h1>{naslov}</h1>
        <p>{opis}</p>
      </div>
    </header>
  );
}
