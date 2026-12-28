import json
import os
from io import BytesIO

import pytest

from models.location import Location

URL = "/api/locations"
PODACI = dict(naziv="Dunav", latitude=45.25123456, longitude=19.84, tip_vode="reka",
              ciljne_ribe=["šaran", "som"], sezona="leto", doba_dana="jutro",
              trajanje_izleta="3 sata", tezina="početnik", broj_ribolovaca=2,
              oprema_mamci="kukuruz", tehnika="plovak", besplatno=True)


def dodaj(client, podaci):
    return client.post(URL, data={
        "podaci": json.dumps(podaci),
        "slika": (BytesIO(b"\x89PNG\r\n\x1a\nabc"), "reka.png"),
    })


def test_obavezna_slika(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika("autor"))
    odgovor = client.post(URL, json=PODACI)
    assert odgovor.status_code == 400
    assert "slika" in odgovor.json["greske"]
    losa = client.post(URL, data={"podaci": json.dumps(PODACI),
                                  "slika": (BytesIO(b"x"), "x.png")})
    assert losa.status_code == 400
    assert Location.query.count() == 0


def test_ribolovac(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    assert client.post(URL, json=PODACI).status_code == 403


@pytest.mark.parametrize("izmena", [
    {"tip_vode": "xyz"}, {"latitude": 91}, {"longitude": -181}, {"latitude": "abc"}, {"naziv": " "},
    {"ciljne_ribe": []}, {"tezina": "lako"}, {"broj_ribolovaca": 1.5},
    {"broj_ribolovaca": 0}, {"autor_id": 2}, {"besplatno": "false"},
])
def test_validacija(client, prijava, napravi_korisnika, izmena):
    prijava(napravi_korisnika("autor"))
    assert dodaj(client, {**PODACI, **izmena}).status_code == 400


@pytest.fixture
def lokacija(client, prijava, napravi_korisnika):
    autor = napravi_korisnika("autor")
    prijava(autor)
    odgovor = dodaj(client, PODACI)
    assert odgovor.status_code == 201
    assert odgovor.json["slika"]
    assert odgovor.json["latitude"] == PODACI["latitude"]
    return autor, URL + "/" + str(odgovor.json["id"])


def test_tudja(client, lokacija, prijava, napravi_korisnika):
    _, url = lokacija
    prijava(napravi_korisnika("autor"))
    assert client.get(URL + "/mine").json["lokacije"] == []
    assert client.put(url, json=PODACI).status_code == 403
    assert client.delete(url).status_code == 403
    prethodna = client.get(url).json["slika"]
    assert client.post(url + "/image").status_code == 403


def test_izmena_i_brisanje(client, lokacija):
    _, url = lokacija
    assert client.put(url, json=dict(PODACI, naziv="Tisa")).json["naziv"] == "Tisa"
    assert client.post(url + "/image", data={"slika": (BytesIO(b"x"), "x.png")}).status_code == 400
    slika = b"\x89PNG\r\n\x1a\nabc"
    odgovor = client.post(url + "/image", data={"slika": (BytesIO(slika), "x.png")})
    assert client.get("/uploads/" + odgovor.json["slika"]).data == slika
    assert client.delete(url).status_code == 204
    assert client.delete(url).status_code == 404


def test_stare_slike_se_brisu(client, app, lokacija):
    _, url = lokacija
    folder = app.config["UPLOAD_FOLDER"]
    prva = client.get(url).json["slika"]

    def nova():
        return {"slika": (BytesIO(b"\x89PNG\r\n\x1a\nabc"), "x.png")}

    client.put(url, json=PODACI)
    client.post(url + "/image", data={"slika": (BytesIO(b"x"), "x.png")})
    assert os.listdir(folder) == [prva]

    druga = client.put(url, data={"podaci": json.dumps(PODACI), **nova()}).json["slika"]
    assert druga != prva
    assert os.listdir(folder) == [druga]

    treca = client.post(url + "/image", data=nova()).json["slika"]
    assert os.listdir(folder) == [treca]

    ulov = dict(vrsta="som", tezina_kg=5, duzina_cm=80, datum="2026-06-14")
    odgovor = client.post(url + "/catches", data={"podaci": json.dumps(ulov), **nova()})
    assert odgovor.status_code == 201
    assert len(os.listdir(folder)) == 2
    assert client.delete(url).status_code == 204
    assert os.listdir(folder) == []


def test_brisanje_autora(client, lokacija, prijava, napravi_korisnika):
    autor, _ = lokacija
    prijava(napravi_korisnika("admin"))
    assert client.delete(f"/api/admin/users/{autor.id}").status_code == 204
    assert Location.query.count() == 0


def test_neprijavljen(client):
    assert client.get(URL + "/mine").status_code == 401
    assert client.post(URL, json=PODACI).status_code == 401


def test_granice_i_obavezna_polja(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika("autor"))
    for ime in PODACI.keys() - {"besplatno"}:
        podaci = PODACI.copy()
        del podaci[ime]
        assert dodaj(client, podaci).status_code == 400, ime
    for znak in (-1, 1):
        podaci = dict(PODACI, latitude=90 * znak, longitude=180 * znak)
        assert dodaj(client, podaci).status_code == 201
    assert len(client.get(URL + "/mine").json["lokacije"]) == 2


def test_neispravna_izmena_ne_menja_podatke(client, lokacija):
    _, url = lokacija
    podaci = dict(PODACI, naziv="Tisa", latitude=91)
    assert client.put(url, json=podaci).status_code == 400
    assert client.get(URL + "/mine").json["lokacije"][0]["naziv"] == PODACI["naziv"]


def test_ogranicenje_slike(client, lokacija):
    _, url = lokacija
    prethodna = client.get(url).json["slika"]
    assert client.post(url + "/image").status_code == 400
    slika = BytesIO(b"\xff\xd8\xff" + bytes(2 * 1024 * 1024))
    assert client.post(url + "/image", data={"slika": (slika, "x.jpg")}).status_code == 400
    assert client.get(URL + "/mine").json["lokacije"][0]["slika"] == prethodna


def test_javna_lista_i_detalj(client, lokacija, prijava):
    autor, url = lokacija
    dodaj(client, dict(PODACI, naziv="Ada"))
    prijava(None)

    lista = client.get(URL).json["lokacije"]
    detalj = client.get(url)

    assert [l["naziv"] for l in lista] == ["Ada", "Dunav"]
    assert detalj.status_code == 200
    assert detalj.json["naziv"] == PODACI["naziv"]
    assert detalj.json["autor"] == f"{autor.ime} {autor.prezime}"
    assert "email" not in detalj.json


def test_detalj_nepostojece_lokacije(client):
    assert client.get(URL + "/999").status_code == 404


def test_izmene_lokacije_brisu_obe_liste(client, prijava, napravi_korisnika):
    from extensions import uzmi_redis

    prijava(napravi_korisnika("autor"))
    redis = uzmi_redis()
    kljucevi = {"popular_locations": "[]", "top_authors": "[]"}
    redis.mset(kljucevi)
    odgovor = dodaj(client, PODACI)
    assert odgovor.status_code == 201
    assert redis.exists(*kljucevi) == 0
    url = URL + "/" + str(odgovor.json["id"])
    redis.mset(kljucevi)
    assert client.put(url, json=dict(PODACI, naziv="Tisa")).status_code == 200
    assert redis.exists(*kljucevi) == 0
    redis.mset(kljucevi)
    assert client.delete(url).status_code == 204
    assert redis.exists(*kljucevi) == 0
