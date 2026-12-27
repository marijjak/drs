# Vremenska prognoza sa Open-Meteo: preuzimanje, prekidač (circuit breaker) i keš u Redisu.

import json
from datetime import datetime
from http.client import HTTPException
from urllib.parse import urlencode
from urllib.request import urlopen

from services.vreme import utc_iso

BROJ_DANA = 5
TIMEOUT = 5

SVEZA_TRAJE = 30 * 60
REZERVA_TRAJE = 24 * 60 * 60

NAJVISE_GRESAKA = 3
PAUZA = 60
GRESKE_SE_PAMTE = 10 * 60
KLJUC_GRESKE = "cb:weather:fails"
KLJUC_PAUZA = "cb:weather:open"

NAPOMENA = "Prognoza trenutno ne može da se osveži, pa prikazani podaci možda nisu aktuelni."

# Naziv podatka u Open-Meteo i njegov naziv kod nas.
POLJA = {
    "time": "datum",
    "temperature_2m_min": "temp_min",
    "temperature_2m_max": "temp_max",
    "wind_speed_10m_max": "vetar_kmh",
    "wind_direction_10m_dominant": "vetar_pravac",
    "pressure_msl_mean": "pritisak_hpa",
    "precipitation_sum": "padavine_mm",
    "weather_code": "kod_vremena",
}


class PrognozaNedostupna(Exception):
    pass


def _pozovi_api(api_url, latitude, longitude):
    """Vraća listu dana. Uz svaki dan je i promena pritiska u odnosu na prethodni."""
    upit = urlencode({
        "latitude": latitude,
        "longitude": longitude,
        "daily": ",".join(ime for ime in POLJA if ime != "time"),
        "timezone": "auto",
        "forecast_days": BROJ_DANA,
        "past_days": 1,  # jučerašnji dan treba samo da bi se izračunala promena pritiska za danas
    })
    with urlopen(f"{api_url}?{upit}", timeout=TIMEOUT) as odgovor:
        kolone = json.load(odgovor)["daily"]

    dani = [dict(zip(POLJA.values(), red)) for red in zip(*(kolone[ime] for ime in POLJA))]
    if len(dani) != BROJ_DANA + 1 or any(None in dan.values() for dan in dani):
        raise ValueError("Open-Meteo nije vratio sve podatke.")
    for prethodni, dan in zip(dani, dani[1:]):
        dan["promena_pritiska"] = round(dan["pritisak_hpa"] - prethodni["pritisak_hpa"], 1)
    return dani[1:]


def prekidac_otvoren(veza):
    """Dok je prekidač otvoren, Open-Meteo se ne poziva."""
    return bool(veza.exists(KLJUC_PAUZA))


def _zabelezi_gresku(veza):
    greske = veza.incr(KLJUC_GRESKE)
    veza.expire(KLJUC_GRESKE, GRESKE_SE_PAMTE)
    # Brojač posle pauze ostaje, pa je za novu pauzu dovoljan samo jedan neuspeo pokušaj.
    if greske >= NAJVISE_GRESAKA:
        veza.set(KLJUC_PAUZA, 1, ex=PAUZA)


def preuzmi_prognozu(veza, api_url, latitude, longitude):
    """Preuzima prognozu preko prekidača, ili baca PrognozaNedostupna."""
    if prekidac_otvoren(veza):
        raise PrognozaNedostupna("Pozivi su pauzirani.")
    try:
        dani = _pozovi_api(api_url, latitude, longitude)
    except (OSError, HTTPException, ValueError, KeyError, TypeError) as e:
        _zabelezi_gresku(veza)
        raise PrognozaNedostupna(str(e)) from e
    veza.delete(KLJUC_GRESKE)
    return dani


def sacuvaj_prognozu(veza, lokacija_id, koordinate, dani):
    podaci = json.dumps({
        "koordinate": koordinate,
        "preuzeto": utc_iso(datetime.utcnow().replace(microsecond=0)),
        "zastarelo": False,
        "napomena": None,
        "dani": dani,
    })
    veza.set(f"weather:{lokacija_id}", podaci, ex=SVEZA_TRAJE)
    veza.set(f"weather_last:{lokacija_id}", podaci, ex=REZERVA_TRAJE)


def _procitaj(veza, kljuc, koordinate):
    podaci = json.loads(veza.get(kljuc) or "null")
    # Kad autor promeni koordinate lokacije, stara prognoza više ne važi.
    return podaci if podaci and podaci["koordinate"] == koordinate else None


def sveza_prognoza(veza, lokacija_id, koordinate):
    """Prognoza mlađa od 30 minuta, ili None."""
    return _procitaj(veza, f"weather:{lokacija_id}", koordinate)


def poslednja_prognoza(veza, lokacija_id, koordinate):
    """Rezerva kad Open-Meteo ne radi: poslednja prognoza iz prethodna 24 sata, ili None."""
    podaci = _procitaj(veza, f"weather_last:{lokacija_id}", koordinate)
    return {**podaci, "zastarelo": True, "napomena": NAPOMENA} if podaci else None
