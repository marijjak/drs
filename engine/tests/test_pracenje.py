import json

import pytest

import auth_veza
from extensions import db
from models.follow import Follow
from models.location import Location
from sockets.notifications_ws import notify_users, odrzavaj_vezu, veze

ULOV = dict(vrsta="som", tezina_kg=12.5, duzina_cm=110, datum="2026-06-14")


class LazniSocket:
    """Zamena za pravi WebSocket: pamti poruke, a receive() glumi da je klijent otišao."""

    def __init__(self, pukao=False):
        self.poslato, self.pukao, self.zatvoren, self.prijavljen = [], pukao, None, None

    def send(self, poruka):
        if self.pukao:
            raise ConnectionError("veza je zatvorena")
        self.poslato.append(json.loads(poruka))

    def receive(self):
        self.baza_zauzeta = db.session().in_transaction()
        self.prijavljen = [id for id, ws in veze if ws is self]
        raise ConnectionError("klijent je otišao")

    def close(self, reason, message):
        self.zatvoren = reason


@pytest.fixture(autouse=True)
def bez_veza():
    veze.clear()
    yield
    veze.clear()


@pytest.fixture
def otvori():
    def otvori(korisnik, **podesavanja):
        ws = LazniSocket(**podesavanja)
        veze.append((korisnik.id, ws))
        return ws

    return otvori


@pytest.fixture
def lokacija(napravi_korisnika):
    lokacija = Location(
        autor_id=napravi_korisnika("autor").id, naziv="Tisa", latitude=45.2, longitude=20.3, tip_vode="reka",
        ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 sata",
        tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz", tehnika="plovak",
    )
    db.session.add(lokacija)
    db.session.commit()
    return lokacija


@pytest.fixture
def url(lokacija):
    return f"/api/locations/{lokacija.id}"


@pytest.fixture
def pratilac(client, url, prijava, napravi_korisnika):
    korisnik = napravi_korisnika()
    prijava(korisnik)
    assert client.post(url + "/follow").json == {"prati": True}
    return korisnik


def test_prati_i_prestani(client, url, pratilac):
    assert client.post(url + "/follow").json == {"prati": True}
    assert Follow.query.count() == 1
    assert client.get(url).json["prati"] is True

    for _ in range(2):
        assert client.delete(url + "/follow").json == {"prati": False}
    assert client.get(url).json["prati"] is False


def test_praceno_vidi_samo_onaj_ko_prati(client, url, pratilac, prijava, napravi_korisnika):
    for korisnik in (napravi_korisnika(), None):
        prijava(korisnik)
        assert client.get(url).json["prati"] is False


def test_neprijavljen_i_nepostojeca_lokacija(client, url, prijava, napravi_korisnika):
    for metoda in (client.post, client.delete):
        prijava(None)
        assert metoda(url + "/follow").status_code == 401
        prijava(napravi_korisnika())
        assert metoda("/api/locations/999/follow").status_code == 404


def test_nov_ulov_stize_samo_pratiocima(client, url, lokacija, pratilac, prijava, napravi_korisnika, otvori):
    drugi = napravi_korisnika(ime="Ana", prezime="Savić")
    kartica1, kartica2, tudja = otvori(pratilac), otvori(pratilac), otvori(drugi)

    prijava(drugi)
    ulov = client.post(url + "/catches", json=ULOV)

    assert ulov.status_code == 201
    poruka = {
        "tip": "nov_ulov", "ulov_id": ulov.json["id"], "location_id": lokacija.id, "lokacija": "Tisa",
        "korisnik": "Ana Savić", "vrsta": "som", "tezina_kg": 12.5,
    }
    assert kartica1.poslato == kartica2.poslato == [poruka]
    assert tudja.poslato == []


def test_bez_obavestenja_za_svoj_ulov_izmenu_i_neispravan_ulov(client, url, pratilac, prijava, napravi_korisnika, otvori):
    ws = otvori(pratilac)
    ulov = client.post(url + "/catches", json=ULOV).json
    assert client.put(f"/api/catches/{ulov['id']}", json=ULOV).status_code == 200
    prijava(napravi_korisnika())
    assert client.post(url + "/catches", json={**ULOV, "tezina_kg": 0}).status_code == 400
    assert ws.poslato == []


def test_ko_prestane_da_prati_vise_ne_dobija_obavestenja(client, url, pratilac, prijava, napravi_korisnika, otvori):
    ws = otvori(pratilac)
    client.delete(url + "/follow")
    prijava(napravi_korisnika())
    assert client.post(url + "/catches", json=ULOV).status_code == 201
    assert ws.poslato == []


def test_pukla_veza_ne_kvari_upis_ulova(client, url, pratilac, prijava, napravi_korisnika, otvori):
    pukla, dobra = otvori(pratilac, pukao=True), otvori(pratilac)
    prijava(napravi_korisnika())
    assert client.post(url + "/catches", json=ULOV).status_code == 201
    assert len(dobra.poslato) == 1
    assert veze == [(pratilac.id, dobra)]


def test_notify_users_bez_primalaca(otvori, app, napravi_korisnika):
    ws = otvori(napravi_korisnika())
    notify_users(set(), {"tip": "nov_ulov"})
    assert ws.poslato == []


def test_brisanje_korisnika_ili_lokacije_brise_pracenje(client, url, pratilac, prijava, napravi_korisnika):
    admin = napravi_korisnika("admin")
    prijava(admin)
    assert client.delete(f"/api/admin/users/{pratilac.id}").status_code == 204
    assert Follow.query.count() == 0

    client.post(url + "/follow")
    prijava(db.session.get(Location, int(url.rsplit("/", 1)[1])).autor)
    assert client.delete(url).status_code == 204
    assert Follow.query.count() == 0


def test_ruta_za_obavestenja_postoji(app):
    assert "/ws/notifications" in {str(pravilo) for pravilo in app.url_map.iter_rules()}


def test_veza_se_otvara_samo_uz_ispravan_token(app, napravi_korisnika, monkeypatch):
    korisnik = napravi_korisnika()
    id_korisnika = korisnik.id
    monkeypatch.setattr(auth_veza, "korisnik_iz_tokena", lambda token: korisnik if token == "dobar" else None)

    ws = LazniSocket()
    with pytest.raises(ConnectionError):
        odrzavaj_vezu(ws, "dobar")
    assert (ws.prijavljen, ws.zatvoren) == ([id_korisnika], None)
    assert veze == []

    for token in ("los", None):
        ws = LazniSocket()
        odrzavaj_vezu(ws, token)
        assert (ws.prijavljen, ws.zatvoren) == (None, 1008)


def test_otvorena_veza_ne_zauzima_bazu(app, napravi_korisnika, monkeypatch):
    korisnik = napravi_korisnika()
    monkeypatch.setattr(auth_veza, "korisnik_iz_tokena", lambda token: db.session.merge(korisnik))
    ws = LazniSocket()
    with pytest.raises(ConnectionError):
        odrzavaj_vezu(ws, "dobar")
    assert ws.baza_zauzeta is False
