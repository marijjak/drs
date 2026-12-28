/** Prijava i registracija: slika preko cele strane, poruka levo, a forma desno. */
export default function StranaNaloga({ slika, poruka, opis, naslov, siroka, children }) {
  return (
    <div className="nalog">
      <img className="nalog-slika" src={slika} alt="" />
      <div className="nalog-sadrzaj">
        <header>
          <h1>{poruka}</h1>
          <p>{opis}</p>
        </header>
        <section className={`nalog-forma${siroka ? " siroka" : ""}`}>
          <h2>{naslov}</h2>
          {children}
        </section>
      </div>
    </div>
  );
}
