import { najblizeMesto } from "./karta";

export const PRAZNI_FILTERI = {
  q: "", voda: "", riba: "", sezona: "", doba: "", tezina: "", deca: "", noc: "", besplatno: "",
};

export const OZNAKE = { deca: "za_decu", noc: "nocni_ribolov", besplatno: "besplatno" };

export function uprosti(tekst) {
  return String(tekst ?? "")
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

export const velikoSlovo = (tekst) => tekst.charAt(0).toUpperCase() + tekst.slice(1);

export function koraci(tehnika) {
  return tehnika.split(/\r?\n/).map((red) => red.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean);
}

export function razlicite(vrednosti) {
  const mapa = new Map();
  for (const v of vrednosti) if (v && !mapa.has(uprosti(v))) mapa.set(uprosti(v), v);
  return [...mapa.values()].sort((a, b) => a.localeCompare(b, "sr-Latn"));
}

function odgovaraTekstu(l, upit) {
  const mesto = najblizeMesto(l.latitude, l.longitude)?.naziv;
  const sve = uprosti([l.naziv, l.tip_vode, l.sezona, l.autor, mesto, ...l.ciljne_ribe].join(" "));
  return uprosti(upit).split(/\s+/).every((rec) => sve.includes(rec) || sve.replace(/dj/g, "d").includes(rec));
}

export function filtriraj(lokacije, f) {
  const isto = (a, b) => !b || uprosti(a) === uprosti(b);
  return lokacije.filter(
    (l) =>
      odgovaraTekstu(l, f.q) &&
      isto(l.tip_vode, f.voda) &&
      (!f.riba || l.ciljne_ribe.some((r) => isto(r, f.riba))) &&
      isto(l.sezona, f.sezona) &&
      isto(l.doba_dana, f.doba) &&
      isto(l.tezina, f.tezina) &&
      Object.entries(OZNAKE).every(([kljuc, oznaka]) => !f[kljuc] || l[oznaka])
  );
}

function saMnozinom(n, malo, mnogo) {
  const d = n % 10;
  const s = n % 100;
  return `${n} ${d >= 2 && d <= 4 && (s < 12 || s > 14) ? malo : mnogo}`;
}

export const brojLokacija = (n) => saMnozinom(n, "lokacije", "lokacija");

export const brojOcena = (n) => saMnozinom(n, "ocene", "ocena");
