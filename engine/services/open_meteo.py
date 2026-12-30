# Preuzimanje prognoze sa Open-Meteo. Jedini fajl koji zna kako izgledaju njihov upit i odgovor.

import json
from http.client import HTTPException
from urllib.parse import urlencode
from urllib.request import urlopen

BROJ_DANA = 5
TIMEOUT = 5

# Mreža ne radi, servis je vratio grešku ili odgovor nije u očekivanom obliku.
GRESKE = (OSError, HTTPException, ValueError, KeyError, TypeError)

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


def preuzmi_dane(api_url, latitude, longitude):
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
