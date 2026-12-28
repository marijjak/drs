import json
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from extensions import db, uzmi_redis
from models.location import Location
from services import obrada_prognoze
from services.prognoza_kes import sacuvaj_prognozu
from services.scoring import DOBAR_DAN, FORMULA, OPASNO, SAVETI, deo_poena, oceni_dan
from tests.test_weather import KLJUC_GRESKE, KLJUC_PAUZA, KOLONE

IDEALAN = dict(datum="2026-05-10", temp_min=12, temp_max=22, vetar_kmh=8, vetar_pravac=180,
               pritisak_hpa=1015, padavine_mm=0, kod_vremena=1, promena_pritiska=0.5)
MESTO = [44.825, 21.335]


# Formula

def test_tezine_daju_sto_poena():
    assert sum(najvise for najvise, _ in FORMULA.values()) == 100


@pytest.mark.parametrize("vrednost, deo", [
    (-5, 0), (0, 0), (6, 0.5), (12, 1), (20, 1), (24, 1), (29.5, 0.5), (35, 0), (50, 0),
])
def test_deo_poena(vrednost, deo):
    assert deo_poena(vrednost, (0, 12, 24, 35)) == deo


@pytest.mark.parametrize("izmena, ocena, kategorija", [
    ({}, 100, "povoljni"),
    ({"promena_pritiska": 6}, 88, "povoljni"),
    ({"promena_pritiska": -6}, 88, "povoljni"),
    ({"temp_min": 3, "temp_max": 9}, 88, "povoljni"),
    ({"vetar_kmh": 27.5, "padavine_mm": 8, "pritisak_hpa": 1027.5}, 75, "povoljni"),
    ({"temp_min": -4, "temp_max": 4, "padavine_mm": 15}, 65, "umereni"),
    ({"temp_min": -4, "temp_max": 4, "padavine_mm": 15, "promena_pritiska": 10}, 40, "umereni"),
    ({"temp_min": -4, "temp_max": 4, "padavine_mm": 15, "promena_pritiska": 10,
      "pritisak_hpa": 990}, 25, "nepovoljni"),
])
def test_ocena_za_poznate_podatke(izmena, ocena, kategorija):
    dan = oceni_dan({**IDEALAN, **izmena})
    assert (dan["ocena"], dan["kategorija"]) == (ocena, kategorija)


@pytest.mark.parametrize("izmena", [{"vetar_kmh": 40}, {"kod_vremena": 95}])
def test_po_opasnom_vremenu_dan_je_uvek_nepovoljan(izmena):
    dan = oceni_dan({**IDEALAN, **izmena})
    assert (dan["ocena"], dan["kategorija"], dan["preporuka"]) == (39, "nepovoljni", OPASNO)


def test_preporuka_objasnjava_najveci_gubitak():
    assert oceni_dan(IDEALAN)["preporuka"] == DOBAR_DAN
    dan = {**IDEALAN, "vetar_kmh": 39, "padavine_mm": 15}
    assert oceni_dan(dan)["preporuka"] == SAVETI["vetar"]


# Ruta

@pytest.fixture
def lokacija(napravi_korisnika):
    lokacija = Location(
        autor_id=napravi_korisnika("autor").id, naziv="Dunav", latitude=MESTO[0], longitude=MESTO[1],
        tip_vode="reka", ciljne_ribe=["som"], sezona="leto", doba_dana="jutro",
        trajanje_izleta="3 sata", tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz",
        tehnika="plovak",
    )
    db.session.add(lokacija)
    db.session.commit()
    return lokacija


@pytest.fixture
def ruta(lokacija):
    return f"/api/locations/{lokacija.id}/forecast"


@pytest.fixture
def pokrenuti(monkeypatch):
    """Zamenjuje Process: samo pamti argumente, pa prognoza ostaje u obradi."""
    procesi = []

    class LazniProces:
        def __init__(self, target, args):
            procesi.append(args)

        def start(self):
            pass

    monkeypatch.setattr(obrada_prognoze, "Process", LazniProces)
    return procesi


@pytest.fixture
def open_meteo(app):
    """Lažni Open-Meteo na pravom portu, jer ga poziva zaseban proces."""

    class Odgovor(BaseHTTPRequestHandler):
        def do_GET(self):
            self.server.poziva += 1
            self.send_response(self.server.status)
            self.end_headers()
            self.wfile.write(json.dumps({"daily": KOLONE}).encode())

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Odgovor)
    server.status, server.poziva = 200, 0
    threading.Thread(target=server.serve_forever, daemon=True).start()
    app.config["WEATHER_API_URL"] = f"http://127.0.0.1:{server.server_address[1]}"
    yield server
    server.shutdown()
    server.server_close()


def sacekaj(client, ruta):
    for _ in range(200):
        odgovor = client.get(ruta)
        if odgovor.status_code != 202:
            return odgovor
        time.sleep(0.1)
    pytest.fail("Prognoza nije završena za 20 sekundi.")


def test_proces_preuzima_i_ocenjuje_prognozu(client, pravi_redis, open_meteo, ruta):
    prvi = client.get(ruta)
    assert (prvi.status_code, prvi.json) == (202, {"status": "u_obradi"})

    odgovor = sacekaj(client, ruta)
    assert odgovor.status_code == 200
    assert odgovor.json["zastarelo"] is False
    assert [d["datum"] for d in odgovor.json["dani"]] == KOLONE["time"][1:]
    assert all(0 <= d["ocena"] <= 100 and d["kategorija"] and d["preporuka"] for d in odgovor.json["dani"])

    assert client.get(ruta).json == odgovor.json
    assert open_meteo.poziva == 1


def test_pad_apija_vraca_poslednju_prognozu(client, pravi_redis, open_meteo, lokacija, ruta):
    sacuvaj_prognozu(pravi_redis, lokacija.id, MESTO, [IDEALAN])
    pravi_redis.delete(f"weather:{lokacija.id}")
    open_meteo.status = 500

    odgovor = sacekaj(client, ruta)
    assert odgovor.status_code == 200
    assert odgovor.json["zastarelo"] is True
    assert odgovor.json["napomena"]
    assert odgovor.json["dani"] == [IDEALAN]
    assert pravi_redis.get(KLJUC_GRESKE) == "1"


def test_pad_apija_bez_rezerve_vraca_poruku_a_stranica_radi(client, pravi_redis, open_meteo, lokacija, ruta):
    open_meteo.status = 500
    odgovor = sacekaj(client, ruta)
    assert odgovor.status_code == 503
    assert odgovor.json == {"greska": "Prognoza trenutno nije dostupna."}
    assert client.get(f"/api/locations/{lokacija.id}").status_code == 200


def test_za_istu_lokaciju_radi_samo_jedan_proces(client, ruta, pokrenuti):
    assert client.get(ruta).status_code == 202
    assert client.get(ruta).status_code == 202
    assert len(pokrenuti) == 1


def test_dok_je_prekidac_otvoren_proces_se_ne_pokrece(client, ruta, pokrenuti):
    uzmi_redis().set(KLJUC_PAUZA, 1)
    assert client.get(ruta).status_code == 503
    assert pokrenuti == []


def test_nepostojeca_lokacija(client, pokrenuti):
    assert client.get("/api/locations/999/forecast").status_code == 404
    assert pokrenuti == []
