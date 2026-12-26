import os
import threading
import time

import pytest
import redis
from fakeredis import TcpFakeServer

from services import izvestaj
from services.izvestaj import GOTOV, GRESKA, U_OBRADI, pokreni_izvestaj, putanja_izvestaja
from services.pdf import napravi_pdf

RUTA = "/api/admin/reports"
PRAZNO = {"top_autori": [], "najcesca_vrsta": None, "ukupno_ulova": 0}
PODACI = {
    "top_autori": [{"ime": "Đorđe <Šćepanović> & sin", "prosecna_ocena": 4.5, "broj_ocena": 2}],
    "najcesca_vrsta": {"vrsta": "smuđ", "broj": 3},
    "ukupno_ulova": 7,
}


@pytest.fixture
def pravi_redis(app):
    """Redis na pravom portu, jer mu zaseban proces pristupa preko mreže."""
    server = TcpFakeServer(("127.0.0.1", 0), server_type="redis")
    nit = threading.Thread(target=server.serve_forever, daemon=True)
    nit.start()
    app.config["REDIS_URL"] = f"redis://127.0.0.1:{server.server_address[1]}/0"
    app.extensions["redis"] = redis.from_url(app.config["REDIS_URL"], decode_responses=True)
    yield app.extensions["redis"]
    server.shutdown()
    server.server_close()


@pytest.fixture
def pokrenuti(monkeypatch):
    """Zamenjuje Process: samo pamti argumente, pa izveštaj ostaje u obradi."""
    procesi = []

    class LazniProces:
        def __init__(self, target, args):
            procesi.append(args)

        def start(self):
            pass

    monkeypatch.setattr(izvestaj, "Process", LazniProces)
    return procesi


@pytest.fixture
def admin(prijava, napravi_korisnika):
    prijava(napravi_korisnika("admin"))


def sacekaj(client, report_id):
    for _ in range(100):
        status = client.get(f"{RUTA}/{report_id}").json["status"]
        if status != U_OBRADI:
            return status
        time.sleep(0.1)
    pytest.fail("Izveštaj nije završen za 10 sekundi.")


def test_admin_pravi_i_preuzima_izvestaj(client, pravi_redis, admin):
    odgovor = client.post(RUTA)
    assert odgovor.status_code == 202
    assert odgovor.json["status"] == U_OBRADI
    report_id = odgovor.json["report_id"]

    assert sacekaj(client, report_id) == GOTOV
    pdf = client.get(f"{RUTA}/{report_id}/pdf")

    assert pdf.mimetype == "application/pdf"
    assert "izvestaj.pdf" in pdf.headers["Content-Disposition"]
    assert pdf.data.startswith(b"%PDF")


def test_neuspeli_izvestaj_dobija_status_greska(client, pravi_redis, admin):
    report_id = pokreni_izvestaj({})
    assert sacekaj(client, report_id) == GRESKA


def test_izvestaj_u_obradi_ne_moze_da_se_preuzme(client, pokrenuti, admin):
    report_id = client.post(RUTA).json["report_id"]

    assert client.get(f"{RUTA}/{report_id}").json == {"report_id": report_id, "status": U_OBRADI}
    assert client.get(f"{RUTA}/{report_id}/pdf").status_code == 404
    assert pokrenuti[0][2] == PRAZNO


def test_nepostojeci_izvestaj_vraca_404(client, admin):
    assert client.get(f"{RUTA}/nepoznat").status_code == 404
    assert client.get(f"{RUTA}/nepoznat/pdf").status_code == 404


@pytest.mark.parametrize("podaci", [PODACI, PRAZNO])
def test_napravi_pdf(tmp_path, podaci):
    putanja = tmp_path / "izvestaj.pdf"
    napravi_pdf(podaci, str(putanja))
    assert putanja.read_bytes().startswith(b"%PDF")


def test_stari_izvestaji_se_brisu(client, pravi_redis, admin):
    star = putanja_izvestaja("star")
    os.makedirs(os.path.dirname(star))
    open(star, "w").close()
    pre_dva_sata = time.time() - 2 * 60 * 60
    os.utime(star, (pre_dva_sata, pre_dva_sata))

    sacekaj(client, pokreni_izvestaj(PRAZNO))

    assert not os.path.exists(star)
