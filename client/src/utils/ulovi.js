import { ispisiBroj } from "./broj";
import { danas } from "./validacija";

const MAX_SLIKA = 2 * 1024 * 1024;
const OBAVEZNO = "Ovo polje je obavezno.";

// Prihvata i zarez i tačku: "4,25" i "4.25" su isti broj.
export const uBroj = (tekst) => Number(tekst.trim().replace(",", "."));

function proveriBroj(tekst, decimala) {
  if (!tekst.trim()) return OBAVEZNO;
  const ispravan = new RegExp(`^\\d+([.,]\\d{1,${decimala}})?$`).test(tekst.trim());
  const broj = uBroj(tekst);
  if (ispravan && broj > 0 && broj <= 1000) return null;
  return `Unesite broj veći od 0 i najviše 1000 (broj decimala: do ${decimala}).`;
}

function proveriDatum(datum) {
  if (!datum) return OBAVEZNO;
  if (datum > danas()) return "Datum ulova ne može biti u budućnosti.";
  return datum < "1900-01-01" ? "Unesite ispravan datum." : null;
}

function proveriSliku(slika) {
  if (!slika) return null;
  const ispravna = /\.(png|jpe?g)$/i.test(slika.name) && slika.size > 0 && slika.size <= MAX_SLIKA;
  return ispravna ? null : "Izaberite JPG ili PNG sliku do 2 MB.";
}

export function proveriUlov({ vrsta, tezina_kg, duzina_cm, datum, slika }) {
  const greske = {
    vrsta: !vrsta.trim() ? OBAVEZNO : vrsta.trim().length > 80 ? "Najviše 80 znakova." : null,
    tezina_kg: proveriBroj(tezina_kg, 3),
    duzina_cm: proveriBroj(duzina_cm, 1),
    datum: proveriDatum(datum),
    slika: proveriSliku(slika),
  };
  return Object.fromEntries(Object.entries(greske).filter(([, poruka]) => poruka));
}

const ispisi = (broj) => ispisiBroj(broj, 3);

export const tezina = (ulov) => `${ispisi(ulov.tezina_kg)} kg`;

export const duzina = (ulov) => `${ispisi(ulov.duzina_cm)} cm`;

export const mere = (ulov) => `${tezina(ulov)} · ${ispisi(ulov.duzina_cm)} cm`;

export const najveciUlov = (ulovi) =>
  ulovi.reduce((najveci, u) => (!najveci || u.tezina_kg > najveci.tezina_kg ? u : najveci), null);

/** Vrsta koja se najviše puta javlja. Kod istog broja prednost ima skorija, jer su ulovi poređani od najnovijeg. */
export function najcescaVrsta(ulovi) {
  const broj = new Map();
  for (const { vrsta } of ulovi) {
    const naziv = vrsta.toLowerCase();
    broj.set(naziv, (broj.get(naziv) || 0) + 1);
  }
  return [...broj].reduce((prva, druga) => (druga[1] > prva[1] ? druga : prva), [null, 0])[0];
}

export const datumUlova = (datum) =>
  new Date(datum).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
