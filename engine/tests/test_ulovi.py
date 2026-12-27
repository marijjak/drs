import json
import os
from datetime import date, timedelta
from io import BytesIO
from types import SimpleNamespace

import pytest

from extensions import db
from models.catch import Catch
from models.location import Location
from services.catches import rekordni_ulov

PNG = b"\x89PNG\r\n\x1a\nabc"
MOJI = "/api/users/me/catches"
PODACI = dict(vrsta="šaran", tezina_kg=4.25, duzina_cm=62.5, datum="2026-06-14")


@pytest.fixture
def autor(napravi_korisnika):
    return napravi_korisnika("autor", ime="Milan", prezime="Jovanović")


@pytest.fixture
def lokacija(autor):
    lokacija = Location(
        autor_id=autor.id, naziv="Dunav", latitude=45.25, longitude=19.84, tip_vode="reka",
        ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 sata",
        tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz", tehnika="plovak",
    )
    db.session.add(lokacija)
    db.session.commit()
    return f"/api/locations/{lokacija.id}"


@pytest.fixture
def ribolovac(prijava, napravi_korisnika):
    korisnik = napravi_korisnika()
    prijava(korisnik)
    return korisnik


@pytest.fixture
def dodaj(client, lokacija):
    def dodaj(**izmena):
        odgovor = client.post(lokacija + "/catches", json={**PODACI, **izmena})
        assert odgovor.status_code == 201
        return odgovor.json

    return dodaj


def sa_slikom(sadrzaj=PNG, ime="riba.png", podaci=PODACI):
    return {"podaci": json.dumps(podaci), "slika": (BytesIO(sadrzaj), ime)}


def test_ribolovac_dodaje_ulov_bez_slike(client, dodaj, ribolovac):
    ulov = dodaj()
    assert {ime: ulov[ime] for ime in PODACI} == PODACI
    assert ulov["slika"] is None
    assert ulov["user_id"] == ribolovac.id
    assert (ulov["korisnik"], ulov["lokacija"]) == ("Pera Perić", "Dunav")
    assert client.get(MOJI).json["ulovi"] == [ulov]


def test_autor_dodaje_ulov_na_svojoj_lokaciji(dodaj, prijava, autor):
    prijava(autor)
    assert dodaj()["user_id"] == autor.id


def test_admin_i_neprijavljen_ne_dodaju_ulov(client, lokacija, prijava, napravi_korisnika):
    prijava(napravi_korisnika("admin"))
    assert client.post(lokacija + "/catches", json=PODACI).status_code == 403
    prijava(None)
    assert client.post(lokacija + "/catches", json=PODACI).status_code == 401
    assert client.get(MOJI).status_code == 401
    assert client.put("/api/catches/1", json=PODACI).status_code == 401
    assert client.delete("/api/catches/1").status_code == 401
    assert Catch.query.count() == 0


def test_nepostojeca_lokacija_i_ulov(client, ribolovac):
    assert client.post("/api/locations/999/catches", json=PODACI).status_code == 404
    assert client.put("/api/catches/999", json=PODACI).status_code == 404
    assert client.delete("/api/catches/999").status_code == 404


@pytest.mark.parametrize("polje, vrednost", [
    ("vrsta", "  "), ("vrsta", "a" * 81), ("vrsta", 5), ("vrsta", None),
    ("tezina_kg", 0), ("tezina_kg", -2), ("tezina_kg", 0.0001), ("tezina_kg", 1000.5),
    ("tezina_kg", "abc"), ("tezina_kg", "NaN"), ("tezina_kg", "1e999999"), ("tezina_kg", True),
    ("tezina_kg", None),
    ("duzina_cm", 0), ("duzina_cm", 1001), ("duzina_cm", ""),
    ("datum", "14.06.2026."), ("datum", "2026-02-30"), ("datum", "0001-01-01"), ("datum", None),
    ("datum", (date.today() + timedelta(days=2)).isoformat()),
])
def test_neispravno_polje_vraca_400(client, lokacija, ribolovac, polje, vrednost):
    odgovor = client.post(lokacija + "/catches", json={**PODACI, polje: vrednost})
    assert odgovor.status_code == 400
    assert list(odgovor.json["greske"]) == [polje]
    assert Catch.query.count() == 0


@pytest.mark.parametrize("telo", [None, {}, [], "tekst"])
def test_prazno_ili_pogresno_telo_vraca_400(client, lokacija, ribolovac, telo):
    assert client.post(lokacija + "/catches", json=telo).status_code == 400


def test_obavezna_su_sva_polja_osim_slike(client, lokacija, ribolovac):
    greske = client.post(lokacija + "/catches", json={}).json["greske"]
    assert greske == {polje: ["Ovo polje je obavezno."] for polje in PODACI}


def test_vlasnik_i_lokacija_ne_mogu_da_se_posalju(client, lokacija, dodaj, ribolovac, autor):
    ulov = dodaj()
    for polje in ("user_id", "location_id", "id"):
        podaci = {**PODACI, polje: 99}
        assert client.post(lokacija + "/catches", json=podaci).status_code == 400
        assert client.put(f"/api/catches/{ulov['id']}", json=podaci).status_code == 400


def test_vrsta_se_cuva_malim_slovima(dodaj, ribolovac):
    assert dodaj(vrsta="  Beli   AMUR ")["vrsta"] == "beli amur"


def test_ulov_sa_slikom(client, lokacija, ribolovac):
    odgovor = client.post(lokacija + "/catches", data=sa_slikom())
    assert odgovor.status_code == 201
    assert client.get("/uploads/" + odgovor.json["slika"]).data == PNG


@pytest.mark.parametrize("sadrzaj, ime", [
    (b"x", "riba.png"), (PNG, "riba.gif"), (PNG + bytes(2 * 1024 * 1024), "riba.png"),
], ids=["sadrzaj", "ekstenzija", "velicina"])
def test_neispravna_slika_vraca_400(client, lokacija, ribolovac, sadrzaj, ime):
    odgovor = client.post(lokacija + "/catches", data=sa_slikom(sadrzaj, ime))
    assert odgovor.status_code == 400
    assert odgovor.json["greske"]["slika"]
    assert Catch.query.count() == 0


def test_neispravan_json_u_formi_vraca_400(client, lokacija, ribolovac):
    assert client.post(lokacija + "/catches", data={"podaci": "{"}).status_code == 400


def test_izmena_svog_ulova(client, lokacija, ribolovac):
    ulov = client.post(lokacija + "/catches", data=sa_slikom()).json
    url = f"/api/catches/{ulov['id']}"

    izmenjen = client.put(url, json={**PODACI, "vrsta": "som", "tezina_kg": 12})
    assert izmenjen.status_code == 200
    assert (izmenjen.json["vrsta"], izmenjen.json["tezina_kg"]) == ("som", 12.0)
    assert izmenjen.json["slika"] == ulov["slika"]

    nova = client.put(url, data=sa_slikom(b"\xff\xd8\xffabc", "nova.jpg")).json["slika"]
    assert nova.endswith(".jpg")


def test_nova_slika_brise_staru_a_brisanje_ulova_i_njegovu(client, app, lokacija, ribolovac):
    ulov = client.post(lokacija + "/catches", data=sa_slikom()).json
    url = f"/api/catches/{ulov['id']}"

    client.put(url, json=PODACI)
    client.put(url, data=sa_slikom(b"x"))
    assert os.listdir(app.config["UPLOAD_FOLDER"]) == [ulov["slika"]]

    nova = client.put(url, data=sa_slikom()).json["slika"]
    assert nova != ulov["slika"]
    assert os.listdir(app.config["UPLOAD_FOLDER"]) == [nova]

    assert client.delete(url).status_code == 204
    assert os.listdir(app.config["UPLOAD_FOLDER"]) == []


def test_brisanje_radi_i_kad_slike_vise_nema(client, app, lokacija, ribolovac):
    ulov = client.post(lokacija + "/catches", data=sa_slikom()).json
    os.remove(os.path.join(app.config["UPLOAD_FOLDER"], ulov["slika"]))
    assert client.delete(f"/api/catches/{ulov['id']}").status_code == 204


def test_neispravna_izmena_ne_menja_ulov(client, dodaj, ribolovac):
    ulov = dodaj()
    url = f"/api/catches/{ulov['id']}"
    assert client.put(url, json={**PODACI, "vrsta": "som", "tezina_kg": 0}).status_code == 400
    losa_slika = sa_slikom(b"x", podaci={**PODACI, "vrsta": "som"})
    assert client.put(url, data=losa_slika).status_code == 400
    assert client.get(MOJI).json["ulovi"] == [ulov]


def test_brisanje_svog_ulova(client, dodaj, ribolovac):
    url = f"/api/catches/{dodaj()['id']}"
    assert client.delete(url).status_code == 204
    assert client.delete(url).status_code == 404
    assert Catch.query.count() == 0


@pytest.mark.parametrize("uloga", ["ribolovac", "autor", "admin"])
def test_tudji_ulov_ne_moze_da_se_menja(client, dodaj, ribolovac, prijava, napravi_korisnika, uloga):
    ulov = dodaj()
    url = f"/api/catches/{ulov['id']}"

    prijava(napravi_korisnika(uloga))
    assert client.put(url, json={**PODACI, "vrsta": "som"}).status_code == 403
    assert client.delete(url).status_code == 403
    assert client.get(MOJI).json["ulovi"] == []

    prijava(ribolovac)
    assert client.get(MOJI).json["ulovi"] == [ulov]


def test_moji_ulovi_najnoviji_prvi(client, dodaj, ribolovac):
    dodaj(vrsta="som", datum="2026-05-01")
    dodaj(vrsta="štuka", datum="2026-07-01")
    dodaj(vrsta="smuđ", datum="2026-05-01")
    assert [u["vrsta"] for u in client.get(MOJI).json["ulovi"]] == ["štuka", "smuđ", "som"]


def test_stranica_lokacije_vraca_ulove_i_rekord(client, lokacija, dodaj, ribolovac, prijava, napravi_korisnika):
    prazna = client.get(lokacija).json
    assert (prazna["ulovi"], prazna["rekordni_ulov"]) == ([], None)

    dodaj(vrsta="som", tezina_kg=18.4, datum="2026-05-01")
    prijava(napravi_korisnika())
    dodaj(vrsta="šaran", tezina_kg=9.5, datum="2026-07-01")

    prijava(None)
    detalj = client.get(lokacija).json
    assert [u["vrsta"] for u in detalj["ulovi"]] == ["šaran", "som"]
    assert detalj["rekordni_ulov"] == detalj["ulovi"][1]


def test_rekordni_ulov():
    def riba(id, tezina_kg):
        return SimpleNamespace(id=id, tezina_kg=tezina_kg)

    assert rekordni_ulov([]) is None
    assert rekordni_ulov([riba(1, 2), riba(2, 10), riba(3, 9.9)]).id == 2
    assert rekordni_ulov([riba(5, 10), riba(4, 10)]).id == 4


def test_brisanje_lokacije_brise_ulove(client, lokacija, dodaj, ribolovac, prijava, autor):
    dodaj()
    prijava(autor)
    assert client.delete(lokacija).status_code == 204
    assert Catch.query.count() == 0


def test_brisanje_korisnika_brise_njegove_ulove(client, lokacija, dodaj, ribolovac, prijava, napravi_korisnika):
    dodaj()
    prijava(napravi_korisnika("admin"))
    assert client.delete(f"/api/admin/users/{ribolovac.id}").status_code == 204
    assert client.get(lokacija).json["ulovi"] == []
