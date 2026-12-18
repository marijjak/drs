import { MESTA } from "../podaci/mesta";
import vode from "../podaci/vode.json";
import { uprosti } from "./pretraga";

const { zapad, jug, istok, sever } = vode.okvir;
const SKALA_X = Math.cos((44.2 * Math.PI) / 180) * 100;

export const SIRINA = (istok - zapad) * SKALA_X;
export const VISINA = (sever - jug) * 100;
export const KOLONE = ["A", "B", "C", "D", "E"];
export const REDOVI = [1, 2, 3, 4, 5, 6];

export function tacka(lat, lon) {
  return { x: (lon - zapad) * SKALA_X, y: (sever - lat) * 100 };
}

export function polje(lat, lon) {
  const { x, y } = tacka(lat, lon);
  if (x < 0 || y < 0 || x >= SIRINA || y >= VISINA) return null;
  return KOLONE[Math.floor((x / SIRINA) * KOLONE.length)] + REDOVI[Math.floor((y / VISINA) * REDOVI.length)];
}

function udaljenost(lat1, lon1, lat2, lon2) {
  const rad = (s) => (s * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

export function najblizeMesto(lat, lon) {
  const [prvo] = MESTA.map((m) => ({ ...m, km: udaljenost(lat, lon, m.lat, m.lon) })).sort((a, b) => a.km - b.km);
  return prvo.km <= 60 ? prvo : null;
}

export function opisPolozaja(lat, lon) {
  const mesto = najblizeMesto(lat, lon);
  if (!mesto) return "";
  return mesto.km < 1.5 ? `kod ${mesto.genitiv}` : `${Math.round(mesto.km)} km od ${mesto.genitiv}`;
}

export function opisVode({ tip_vode: tip, latitude, longitude }) {
  const polozaj = opisPolozaja(latitude, longitude);
  const veza = !polozaj ? "" : polozaj.startsWith("kod") ? " " : ", ";
  return tip.charAt(0).toUpperCase() + tip.slice(1) + veza + polozaj;
}

export function oblikVode(tip) {
  const t = uprosti(tip);
  if (["kanal"].some((r) => t.includes(r))) return "kanal";
  if (["jezer", "akumulac", "bara", "sljunc", "ribnjak", "mrtvaj"].some((r) => t.includes(r))) return "jezero";
  if (["rek", "recic", "potok", "rukavac"].some((r) => t.includes(r))) return "reka";
  return "ostalo";
}
