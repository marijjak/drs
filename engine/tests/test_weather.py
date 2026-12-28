import json
from io import BytesIO
from urllib.error import URLError
from urllib.parse import parse_qs, urlparse

import fakeredis
import pytest

from services import open_meteo
from services.prognoza_kes import poslednja_prognoza, sacuvaj_prognozu, sveza_prognoza
from services.weather import PrognozaNedostupna, prekidac_prognoze, preuzmi_prognozu

KLJUC_GRESKE = "cb:weather:fails"
KLJUC_PAUZA = "cb:weather:open"
MESTO = [44.825, 21.335]
KOLONE = {
    "time": [f"2026-12-{dan}" for dan in range(26, 32)],
    "temperature_2m_min": [1.6, -0.2, -0.2, 1.3, 1.3, 3.8],
    "temperature_2m_max": [5.8, 6.0, 5.2, 10.0, 11.3, 13.0],
    "wind_speed_10m_max": [11.9, 7.2, 9.7, 13.7, 14.3, 21.6],
    "wind_direction_10m_dominant": [327, 322, 234, 292, 160, 154],
    "pressure_msl_mean": [1028.4, 1021.3, 1018.9, 1021.9, 1020.8, 1012.4],
    "precipitation_sum": [0, 0, 0, 1.2, 0, 0],
    "weather_code": [3, 3, 3, 61, 3, 3],
}


@pytest.fixture
def veza():
    return fakeredis.FakeRedis(decode_responses=True)


@pytest.fixture
def api(monkeypatch):
    """Zamenjuje Open-Meteo: vraća ili baca ono što je u api.odgovor i pamti pozive."""

    class LazniApi:
        odgovor = {"daily": KOLONE}
        pozivi = []

        def __call__(self, url, timeout):
            self.pozivi.append((url, timeout))
            if isinstance(self.odgovor, Exception):
                raise self.odgovor
            return BytesIO(json.dumps(self.odgovor).encode())

    lazni = LazniApi()
    lazni.pozivi = []
    monkeypatch.setattr(open_meteo, "urlopen", lazni)
    return lazni


def preuzmi(veza):
    return preuzmi_prognozu(veza, "http://api", *MESTO)


def neuspesno(veza):
    with pytest.raises(PrognozaNedostupna):
        preuzmi(veza)


def test_preuzima_pet_dana_i_racuna_promenu_pritiska(veza, api):
    dani = preuzmi(veza)

    assert [d["datum"] for d in dani] == KOLONE["time"][1:]
    assert dani[0] == {
        "datum": "2026-12-27", "temp_min": -0.2, "temp_max": 6.0, "vetar_kmh": 7.2,
        "vetar_pravac": 322, "pritisak_hpa": 1021.3, "padavine_mm": 0, "kod_vremena": 3,
        "promena_pritiska": -7.1,
    }
    url, timeout = api.pozivi[0]
    upit = parse_qs(urlparse(url).query)
    assert (upit["latitude"], upit["longitude"]) == (["44.825"], ["21.335"])
    assert timeout == 5


@pytest.mark.parametrize("odgovor", [
    URLError("nema mreže"), TimeoutError(), {"error": True}, {"daily": None}, [],
    {"daily": {**KOLONE, "pressure_msl_mean": [None] * 6}},
    {"daily": {**KOLONE, "time": KOLONE["time"][:3]}},
], ids=["mreza", "timeout", "greska", "prazno", "lista", "bez-pritiska", "manje-dana"])
def test_neispravan_odgovor_se_broji_kao_greska(veza, api, odgovor):
    api.odgovor = odgovor
    neuspesno(veza)
    assert veza.get(KLJUC_GRESKE) == "1"


def test_posle_tri_greske_pozivi_se_pauziraju_na_60_sekundi(veza, api):
    api.odgovor = URLError("ne radi")
    neuspesno(veza)
    neuspesno(veza)
    assert not prekidac_prognoze(veza).otvoren()
    neuspesno(veza)
    assert prekidac_prognoze(veza).otvoren()
    assert 0 < veza.ttl(KLJUC_PAUZA) <= 60

    neuspesno(veza)
    assert len(api.pozivi) == 3


def test_posle_pauze_jedna_greska_vraca_pauzu_a_uspeh_brise_greske(veza, api):
    api.odgovor = URLError("ne radi")
    for _ in range(3):
        neuspesno(veza)

    veza.delete(KLJUC_PAUZA)  # kao da je isteklo 60 sekundi
    neuspesno(veza)
    assert prekidac_prognoze(veza).otvoren()

    veza.delete(KLJUC_PAUZA)
    api.odgovor = {"daily": KOLONE}
    assert len(preuzmi(veza)) == 5
    assert not veza.exists(KLJUC_GRESKE)


def test_sveza_prognoza_i_rezerva(veza):
    assert sveza_prognoza(veza, 1, MESTO) is None
    assert poslednja_prognoza(veza, 1, MESTO) is None

    sacuvaj_prognozu(veza, 1, MESTO, [{"datum": "2026-12-27"}])
    sveza = sveza_prognoza(veza, 1, MESTO)
    assert (sveza["zastarelo"], sveza["napomena"]) == (False, None)
    assert 0 < veza.ttl("weather:1") <= 30 * 60
    assert 0 < veza.ttl("weather_last:1") <= 24 * 60 * 60

    veza.delete("weather:1")  # kao da je isteklo 30 minuta
    assert sveza_prognoza(veza, 1, MESTO) is None
    rezerva = poslednja_prognoza(veza, 1, MESTO)
    assert rezerva["zastarelo"] is True
    assert "možda nisu aktuelni" in rezerva["napomena"]
    assert rezerva["dani"] == sveza["dani"]


def test_posle_promene_koordinata_stara_prognoza_ne_vazi(veza):
    sacuvaj_prognozu(veza, 1, MESTO, [])
    assert sveza_prognoza(veza, 1, [45.0, 20.0]) is None
    assert poslednja_prognoza(veza, 1, [45.0, 20.0]) is None
