import axios from "axios";

export const API_URL =
  import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5000`;

export const DOGADJAJ_ODJAVA = "sesija-istekla";
const KLJUC_TOKENA = "token";

export const uzmiToken = () => localStorage.getItem(KLJUC_TOKENA);
export const sacuvajToken = (token) => localStorage.setItem(KLJUC_TOKENA, token);
export const obrisiToken = () => localStorage.removeItem(KLJUC_TOKENA);

export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

api.interceptors.request.use((config) => {
  const token = uzmiToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (odgovor) => odgovor,
  (greska) => {
    const poslatToken = greska.config?.headers?.Authorization;
    if (greska.response?.status === 401 && poslatToken === `Bearer ${uzmiToken()}`) {
      obrisiToken();
      window.dispatchEvent(new Event(DOGADJAJ_ODJAVA));
    }
    return Promise.reject(greska);
  }
);

export async function posaljiZahtev(metoda, putanja, telo, opcije) {
  try {
    const odgovor = await api.request({ method: metoda, url: putanja, data: telo, ...opcije });
    return odgovor.status === 204 ? null : odgovor.data;
  } catch (greska) {
    if (!greska.response) throw { status: 0, greska: "Server trenutno nije dostupan." };
    const podaci = greska.response.data;
    throw { status: greska.response.status, ...(typeof podaci === "object" ? podaci : {}) };
  }
}
