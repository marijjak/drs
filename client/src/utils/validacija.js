const DUZINE = { ime: 50, prezime: 50, email: 120, drzava: 60, ulica: 100, broj: 10 };
const NAZIVI = {
  ime: "Ime", prezime: "Prezime", email: "Email", drzava: "Država", ulica: "Ulica", broj: "Broj",
};

export function danas() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

// Polja koja su ista pri registraciji i izmeni profila.
export function proveriLicnePodatke(forma) {
  const greske = {};
  for (const [polje, max] of Object.entries(DUZINE)) {
    const vrednost = forma[polje].trim();
    if (!vrednost) greske[polje] = `${NAZIVI[polje]} je obavezno polje.`;
    else if (vrednost.length > max) greske[polje] = `Najviše ${max} znakova.`;
  }
  if (!greske.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(forma.email.trim())) {
    greske.email = "Unesite ispravan email.";
  }
  if (!forma.datum_rodjenja) greske.datum_rodjenja = "Datum rođenja je obavezno polje.";
  else if (forma.datum_rodjenja >= danas()) greske.datum_rodjenja = "Datum rođenja mora biti u prošlosti.";
  if (!["muski", "zenski"].includes(forma.pol)) greske.pol = "Izaberite pol.";
  return greske;
}

export function proveriRegistraciju(forma) {
  const greske = proveriLicnePodatke(forma);
  if (forma.lozinka.length < 8) greske.lozinka = "Lozinka mora imati najmanje 8 znakova.";
  else if (forma.lozinka.length > 128) greske.lozinka = "Najviše 128 znakova.";
  if (forma.ponovljena !== forma.lozinka) greske.ponovljena = "Lozinke se ne poklapaju.";
  return greske;
}

export function greskeSaServera(greske = {}) {
  return Object.fromEntries(Object.entries(greske).map(([polje, poruke]) => [polje, [].concat(poruke).join(" ")]));
}

export function trajanje(sekundi) {
  const minuti = Math.floor(sekundi / 60);
  const ostatak = sekundi % 60;
  return minuti ? `${minuti} min ${ostatak} s` : `${ostatak} s`;
}
