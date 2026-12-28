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

// Najveći kod u grupi (WMO kodovi koje šalje Open-Meteo) i njen opis.
const VREME = [
  [0, "Vedro"], [2, "Delimično oblačno"], [3, "Oblačno"], [48, "Magla"], [57, "Rosulja"],
  [67, "Kiša"], [77, "Sneg"], [82, "Pljuskovi"], [86, "Snežni pljuskovi"], [99, "Grmljavina"],
];

export const opisVremena = (kod) => VREME.find(([najvise]) => kod <= najvise)?.[1] ?? "";

const kaoDatum = (datum, opcije) => new Date(datum).toLocaleDateString("sr-Latn-RS", { ...opcije, timeZone: "UTC" });

export function nazivDana(datum) {
  const razlika = Math.round((new Date(datum) - new Date(danas())) / 86400000);
  return ["danas", "sutra"][razlika] ?? kaoDatum(datum, { weekday: "long" });
}

export const kratakDatum = (datum) => kaoDatum(datum, { day: "numeric", month: "long" });

// U rezervnoj prognozi mogu da ostanu i dani koji su već prošli.
export const predstojeciDani = (dani) => dani.filter((d) => d.datum >= danas());
