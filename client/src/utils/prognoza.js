import { danas } from "./validacija";

const PRAVCI = [
  ["S", "severni"], ["SI", "severoistočni"], ["I", "istočni"], ["JI", "jugoistočni"],
  ["J", "južni"], ["JZ", "jugozapadni"], ["Z", "zapadni"], ["SZ", "severozapadni"],
];

// Stepeni govore odakle vetar duva: 0 je sever, 90 istok. Svaki pravac pokriva 45 stepeni.
export function pravacVetra(stepeni) {
  const [oznaka, naziv] = PRAVCI[Math.round(stepeni / 45) % 8];
  return { oznaka, naziv };
}

// Najveći kod u grupi (WMO kodovi koje šalje Open-Meteo), njen opis i crtež.
const VREME = [
  [0, "Vedro", "vedro"], [2, "Delimično oblačno", "promenljivo"], [3, "Oblačno", "oblacno"], [48, "Magla", "magla"],
  [57, "Rosulja", "kisa"], [67, "Kiša", "kisa"], [77, "Sneg", "sneg"], [82, "Pljuskovi", "kisa"],
  [86, "Snežni pljuskovi", "sneg"], [99, "Grmljavina", "grmljavina"],
];

const vremeZaKod = (kod) => VREME.find(([najvise]) => kod <= najvise) ?? [];

export const opisVremena = (kod) => vremeZaKod(kod)[1] ?? "";

export const grupaVremena = (kod) => vremeZaKod(kod)[2];

const kaoDatum = (datum, opcije) => new Date(datum).toLocaleDateString("sr-Latn-RS", { ...opcije, timeZone: "UTC" });

export function nazivDana(datum) {
  const razlika = Math.round((new Date(datum) - new Date(danas())) / 86400000);
  return ["danas", "sutra"][razlika] ?? kaoDatum(datum, { weekday: "long" });
}

export const kratakDatum = (datum) => kaoDatum(datum, { day: "numeric", month: "long" });

// U rezervnoj prognozi mogu da ostanu i dani koji su već prošli.
export const predstojeciDani = (dani) => dani.filter((d) => d.datum >= danas());
