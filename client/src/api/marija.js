// API pozivi za profil i admin stranice (Marija).
//
// Dok engine nema bazu i prijavu (Lana), MOCK = true vraća lažne podatke,
// pa se stranice mogu razvijati i gledati. Kad backend proradi: MOCK = false.
// TODO (Lana): uskladiti API_URL i gde se čuva JWT (ovde: localStorage "token").

export const MOCK = true;
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const WS_URL = API_URL.replace(/^http/, "ws");

function token() {
  return localStorage.getItem("token");
}

async function zahtev(metoda, putanja, telo, jeFormData = false) {
  const zaglavlja = { Authorization: `Bearer ${token()}` };
  if (telo && !jeFormData) zaglavlja["Content-Type"] = "application/json";
  const odgovor = await fetch(API_URL + putanja, {
    method: metoda,
    headers: zaglavlja,
    body: jeFormData ? telo : telo ? JSON.stringify(telo) : undefined,
  });
  const podaci = odgovor.status === 204 ? null : await odgovor.json();
  if (!odgovor.ok) throw { status: odgovor.status, ...podaci };
  return podaci;
}

// ---------- lažni podaci ----------
const pauza = (ms = 300) => new Promise((r) => setTimeout(r, ms));
let mockJa = {
  id: 2, ime: "Pera", prezime: "Perić", email: "pera@primer.rs", datum_rodjenja: "1995-05-17",
  pol: "muski", drzava: "Srbija", ulica: "Glavna", broj: "12", uloga: "ribolovac", slika: null,
};
let mockKorisnici = [
  { id: 1, ime: "Ana", prezime: "Admin", email: "admin@primer.rs", uloga: "admin" },
  { ...mockJa },
  { id: 3, ime: "Jovana", prezime: "Jović", email: "jovana@primer.rs", uloga: "autor" },
];
let mockZahtevi = [
  { id: 1, user_id: 3, ime: "Jovana Jović", email: "jovana@primer.rs", status: "odobren",
    razlog_odbijanja: null, datum_zahteva: "2026-12-10T10:00:00+00:00", datum_odluke: "2026-12-11T09:00:00+00:00" },
  { id: 2, user_id: 4, ime: "Mika Mikić", email: "mika@primer.rs", status: "na_cekanju",
    razlog_odbijanja: null, datum_zahteva: "2026-12-15T18:30:00+00:00", datum_odluke: null },
];

// ---------- profil ----------
export async function mojProfil() {
  if (MOCK) return pauza().then(() => ({ ...mockJa }));
  return zahtev("GET", "/api/users/me");
}

export async function izmeniProfil(podaci) {
  if (MOCK) {
    await pauza();
    if (!podaci.email.includes("@")) throw { status: 400, greske: { email: ["Neispravan email."] } };
    mockJa = { ...mockJa, ...podaci };
    return { ...mockJa };
  }
  return zahtev("PUT", "/api/users/me", podaci);
}

export async function postaviSliku(fajl) {
  if (MOCK) return pauza().then(() => ({ slika: URL.createObjectURL(fajl) }));
  const forma = new FormData();
  forma.append("slika", fajl);
  return zahtev("POST", "/api/users/me/image", forma, true);
}

export function urlSlike(slika) {
  if (!slika) return null;
  // Slike služi engine na /uploads/<ime> (routes/uploads.py)
  return slika.startsWith("blob:") ? slika : `${API_URL}/uploads/${slika}`;
}

export async function zatraziUloguAutora() {
  if (MOCK) {
    await pauza();
    if (mockZahtevi.some((z) => z.user_id === mockJa.id && z.status === "na_cekanju")) {
      throw { status: 400, greska: "Već imate zahtev koji čeka odluku administratora." };
    }
    const z = { id: mockZahtevi.length + 1, user_id: mockJa.id, ime: `${mockJa.ime} ${mockJa.prezime}`,
      email: mockJa.email, status: "na_cekanju", razlog_odbijanja: null,
      datum_zahteva: new Date().toISOString(), datum_odluke: null };
    mockZahtevi = [z, ...mockZahtevi];
    return z;
  }
  return zahtev("POST", "/api/users/me/role-request");
}

// ---------- admin ----------
export async function sviKorisnici() {
  if (MOCK) return pauza().then(() => mockKorisnici.map((k) => ({ ...k })));
  return zahtev("GET", "/api/admin/users");
}

export async function obrisiKorisnika(id) {
  if (MOCK) {
    await pauza();
    mockKorisnici = mockKorisnici.filter((k) => k.id !== id);
    return null;
  }
  return zahtev("DELETE", `/api/admin/users/${id}`);
}

export async function zahteviZaUlogu() {
  if (MOCK) return pauza().then(() => mockZahtevi.map((z) => ({ ...z })));
  return zahtev("GET", "/api/admin/role-requests");
}

export async function odluciOZahtevu(id, odluka, razlog) {
  if (MOCK) {
    await pauza();
    if (odluka === "odbijen" && !(razlog || "").trim()) {
      throw { status: 400, greske: { razlog: ["Za odbijanje zahteva mora se navesti razlog."] } };
    }
    mockZahtevi = mockZahtevi.map((z) => (z.id === id
      ? { ...z, status: odluka, razlog_odbijanja: odluka === "odbijen" ? razlog.trim() : null,
          datum_odluke: new Date().toISOString() }
      : z));
    return mockZahtevi.find((z) => z.id === id);
  }
  return zahtev("PUT", `/api/admin/role-requests/${id}`, { odluka, razlog });
}

// WebSocket /ws/admin: naNovZahtev(poruka) se zove za svaki nov zahtev.
// Vraća funkciju koja zatvara konekciju.
export function slusajNoveZahteve(naNovZahtev) {
  if (MOCK) {
    // U mock režimu na 15 s "stigne" po jedan izmišljen zahtev.
    let n = 100;
    const tajmer = setInterval(() => {
      n += 1;
      naNovZahtev({ tip: "nov_zahtev_za_ulogu", zahtev_id: n, korisnik_id: n,
        ime: `Test Korisnik ${n}`, vreme: new Date().toISOString() });
    }, 15000);
    return () => clearInterval(tajmer);
  }
  const ws = new WebSocket(`${WS_URL}/ws/admin?token=${encodeURIComponent(token())}`);
  ws.onmessage = (dogadjaj) => {
    const poruka = JSON.parse(dogadjaj.data);
    if (poruka.tip === "nov_zahtev_za_ulogu") naNovZahtev(poruka);
  };
  return () => ws.close();
}
