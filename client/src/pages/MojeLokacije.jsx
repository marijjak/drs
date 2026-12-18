import Polje from "../components/Polje";
import { useEffect, useState } from "react";
import { API_URL, posaljiZahtev } from "../api/klijent";

const ruta = "/api/locations";
const oznake = {
  nocni_ribolov: "Noćni ribolov", besplatno: "Besplatno",
  za_decu: "Pogodno za decu", potrebna_dozvola: "Potrebna dozvola",
};
const vode = ["reka", "jezero", "kanal", "more", "šljunčara", "potok", "bara", "ribnjak", "ostalo"];
const polja = [
  ["naziv", "Naziv lokacije", 150],
  ["sezona", "Preporučena sezona", 100], ["doba_dana", "Doba dana", 100],
  ["trajanje_izleta", "Trajanje izleta", 100],
];
const brojevi = [
  ["latitude", "Geografska širina", -90, 90, "any"],
  ["longitude", "Geografska dužina", -180, 180, "any"],
  ["broj_ribolovaca", "Broj ribolovaca", 1, 2147483647, 1],
];

function CiljneRibe({ pocetne = [], greska }) {
  const [ribe, postaviRibe] = useState(pocetne);
  const [unos, promeni] = useState("");

  function dodaj() {
    const vrste = unos.split(",").map(s => s.trim()).filter(Boolean);
    postaviRibe([...new Set([...ribe, ...vrste])]);
    promeni("");
  }

  return (
    <div>
      <Polje naziv="Ciljne ribe" greska={greska} required={!ribe.length} value={unos} placeholder="Upišite vrstu i pritisnite Enter"
        onChange={e => promeni(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            dodaj();
          }
        }} />
      <input type="hidden" name="ciljne_ribe" value={[...ribe, unos.trim()].filter(Boolean).join(",")} />
      <div className="vrste">
        {ribe.map(r => <button key={r} type="button" className="sekundarno"
          aria-label={"Ukloni " + r} onClick={() => postaviRibe(ribe.filter(v => v !== r))}>
          {r} ×
        </button>)}
      </div>
    </div>
  );
}

export default function MojeLokacije() {
  const [lista, postaviListu] = useState(null);
  const [unos, postaviUnos] = useState(null);
  const [greske, postaviGreske] = useState({});
  const [greska, prijavi] = useState("");
  const [zauzeto, cekaj] = useState(false);

  useEffect(() => {
    posaljiZahtev("get", ruta + "/mine")
      .then(({ lokacije }) => postaviListu(lokacije))
      .catch(e => prijavi(e.greska || "Učitavanje nije uspelo."));
  }, []);

  function otvori(lokacija) {
    prijavi("");
    postaviGreske({});
    postaviUnos(lokacija);
  }

  async function obrisi(lokacija) {
    if (!window.confirm("Obrisati lokaciju „" + lokacija.naziv + "“?")) return;
    cekaj(true);
    prijavi("");
    try {
      await posaljiZahtev("delete", ruta + "/" + lokacija.id);
      postaviListu(lista.filter(l => l.id !== lokacija.id));
    } catch (e) {
      prijavi(e.greska || "Brisanje nije uspelo.");
    } finally {
      cekaj(false);
    }
  }

  async function sacuvaj(event) {
    event.preventDefault();
    const forma = new FormData(event.currentTarget);
    const slika = forma.get("slika");
    const poruke = {};
    if (!unos.slika && !slika.name) poruke.slika = "Izaberite sliku lokacije.";
    if (slika.name && (!/\.(png|jpe?g)$/i.test(slika.name) || !slika.size || slika.size > 2097152)) {
      poruke.slika = "Izaberite JPG ili PNG sliku do 2 MB.";
    }
    forma.delete("slika");
    const podaci = Object.fromEntries(forma);
    for (const ime of Object.keys(podaci)) {
      podaci[ime] = podaci[ime].trim();
      if (!podaci[ime]) poruke[ime] = "Ovo polje je obavezno.";
    }
    for (const [ime, , min, max, step] of brojevi) {
      if (!podaci[ime]) continue;
      const broj = Number(podaci[ime]);
      if (!Number.isFinite(broj) || broj < min || broj > max || (step === 1 && !Number.isInteger(broj))) {
        poruke[ime] = step === 1
          ? "Unesite pozitivan ceo broj do 2147483647."
          : `Unesite broj od ${min} do ${max}.`;
      }
      podaci[ime] = broj;
    }
    for (const ime of Object.keys(oznake)) podaci[ime] = forma.has(ime);
    podaci.ciljne_ribe = [...new Set(podaci.ciljne_ribe.split(",").map(s => s.trim()))];
    if (podaci.ciljne_ribe.some(s => !s || s.length > 80)) {
      poruke.ciljne_ribe = "Unesite bar jednu vrstu ribe, do 80 znakova po vrsti.";
    }

    postaviGreske(poruke);
    prijavi("");
    if (Object.keys(poruke).length) return;
    cekaj(true);
    try {
      let telo = podaci;
      if (slika.name) {
        telo = new FormData();
        telo.append("podaci", JSON.stringify(podaci));
        telo.append("slika", slika);
      }
      const rezultat = unos.id
        ? await posaljiZahtev("put", ruta + "/" + unos.id, telo)
        : await posaljiZahtev("post", ruta, telo);
      postaviListu([rezultat, ...lista.filter(l => l.id !== rezultat.id)]);
      postaviUnos(null);
    } catch (e) {
      if (e.greske && !e.greske._schema) {
        const poruke = {};
        for (const [ime, razlozi] of Object.entries(e.greske)) {
          poruke[ime] = ime === "slika" ? razlozi[0] : "Proverite unetu vrednost.";
        }
        postaviGreske(poruke);
      } else {
        prijavi(e.greska || "Čuvanje nije uspelo.");
      }
    } finally {
      cekaj(false);
    }
  }

  return (
    <section className="kartica lokacije">
      <h1>{!unos ? "Moje lokacije" : unos.id ? "Izmena lokacije" : "Nova lokacija"}</h1>
      {greska && <p role="alert" className="greska">{greska}</p>}
      {!unos && lista && <>
        <button disabled={zauzeto} onClick={() => otvori({})}>Dodaj lokaciju</button>
        {!lista.length && <p>Još nemate lokacija.</p>}
        {lista.map(l => (
          <article key={l.id}>
            {l.slika && <img src={API_URL + "/uploads/" + l.slika} alt={l.naziv} />}
            <h2>{l.naziv}</h2>
            <p>{l.tip_vode} · {l.ciljne_ribe.join(", ")}</p>
            <p className="pomoc">{l.latitude}, {l.longitude}</p>
            <div className="akcije">
              <button disabled={zauzeto} onClick={() => otvori(l)}>Izmeni</button>
              <button disabled={zauzeto} className="sekundarno" onClick={() => obrisi(l)}>Obriši</button>
            </div>
          </article>
        ))}
      </>}
      {!lista && !greska && <p>Učitavanje…</p>}
      {unos && <form noValidate onSubmit={sacuvaj}>
        <div className="mreza">
          {polja.map(([ime, naslov, max]) => (
            <Polje key={ime} naziv={naslov} greska={greske[ime]} required
              name={ime} defaultValue={unos[ime]} maxLength={max} />
          ))}
          <Polje naziv="Tip vode" name="tip_vode" required greska={greske.tip_vode}
            defaultValue={unos.tip_vode || ""}>
            <option value="">Izaberite tip vode</option>
            {vode.map(t => <option key={t}>{t}</option>)}
          </Polje>
          {brojevi.map(([ime, naslov, min, max, step]) => (
            <Polje key={ime} naziv={naslov} greska={greske[ime]} required type="number"
              name={ime} defaultValue={unos[ime]} min={min} max={max} step={step} />
          ))}
          <Polje naziv="Težina ribolova" name="tezina" required greska={greske.tezina}
            defaultValue={unos.tezina || ""}>
            <option value="">Izaberite težinu</option>
            {["početnik", "srednji", "napredni"].map(t => <option key={t}>{t}</option>)}
          </Polje>
          <CiljneRibe pocetne={unos.ciljne_ribe} greska={greske.ciljne_ribe} />
        </div>
        {["oprema_mamci", "tehnika"].map((ime, i) => (
          <Polje key={ime} naziv={i ? "Koraci i tehnika ribolova" : "Oprema i mamci"}
            greska={greske[ime]} viseredno required rows="3" maxLength="4000"
            name={ime} defaultValue={unos[ime]} />
        ))}
        <Polje naziv="Slika lokacije (JPG ili PNG do 2 MB)" greska={greske.slika}
          pomoc={unos.slika ? "Ako ne izaberete novu sliku, postojeća ostaje." : undefined}
          required={!unos.slika} name="slika" type="file" accept="image/png,image/jpeg" />
        <div className="mreza">
          {Object.entries(oznake).map(([ime, naslov]) => (
            <label key={ime}><input type="checkbox" name={ime} defaultChecked={unos[ime]} /> {naslov}</label>
          ))}
        </div>
        <div className="akcije">
          <button disabled={zauzeto}>Sačuvaj</button>
          <button disabled={zauzeto} type="button" className="sekundarno" onClick={() => otvori(null)}>Otkaži</button>
        </div>
      </form>}
    </section>
  );
}
