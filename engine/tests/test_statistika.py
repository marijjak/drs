from datetime import date

import pytest

from extensions import db
from models.catch import Catch
from models.location import Location
from models.rating import Rating
from services.statistika import brojevi_platforme, najcesca_vrsta, podaci_za_izvestaj, top_autori


@pytest.fixture
def napravi_lokaciju(napravi_korisnika):
    """Pravi lokaciju; za svaku ocenu dodaje i korisnika koji ju je dao."""

    def napravi(autor, ocene=()):
        lokacija = Location(
            autor_id=autor.id, naziv="Dunav", latitude=45.25, longitude=19.84, tip_vode="reka",
            ciljne_ribe=["som"], sezona="leto", doba_dana="jutro", trajanje_izleta="3 sata",
            tezina="srednji", broj_ribolovaca=2, oprema_mamci="kukuruz", tehnika="plovak",
        )
        db.session.add(lokacija)
        db.session.flush()
        for ocena in ocene:
            db.session.add(Rating(user_id=napravi_korisnika().id, location_id=lokacija.id, ocena=ocena))
        db.session.commit()
        return lokacija

    return napravi


@pytest.fixture
def zabelezi(napravi_korisnika, napravi_lokaciju):
    lokacija = napravi_lokaciju(napravi_korisnika("autor"))

    def zabelezi(*vrste):
        for vrsta in vrste:
            db.session.add(Catch(
                vrsta=vrsta, tezina_kg=2, duzina_cm=40, datum=date(2026, 6, 14),
                user_id=lokacija.autor_id, location_id=lokacija.id,
            ))
        db.session.commit()

    return zabelezi


def test_admin_vidi_brojeve_platforme(client, prijava, napravi_korisnika, napravi_lokaciju):
    prijava(napravi_korisnika("admin"))
    autor = napravi_korisnika("autor")
    napravi_lokaciju(autor, ocene=[5, 4])
    napravi_lokaciju(autor)

    odgovor = client.get("/api/admin/stats")

    # Admin se ne broji: specifikacija traži broj autora i ribolovaca.
    assert odgovor.json == {"korisnici": 3, "autori": 1, "ribolovci": 2, "lokacije": 2}


def test_brojevi_prazne_platforme(app):
    assert brojevi_platforme() == {"korisnici": 0, "autori": 0, "ribolovci": 0, "lokacije": 0}


def test_top_autori_najvise_pet_po_proseku(napravi_korisnika, napravi_lokaciju):
    for ime, ocene in [("Ana", [3]), ("Boris", [5, 4]), ("Ceca", [2]), ("Đorđe", [5]), ("Eva", [4]), ("Filip", [1])]:
        napravi_lokaciju(napravi_korisnika("autor", ime=ime, prezime="Ilić"), ocene)

    autori = top_autori()

    assert [a["ime"] for a in autori] == ["Đorđe Ilić", "Boris Ilić", "Eva Ilić", "Ana Ilić", "Ceca Ilić"]
    assert autori[1] == {"ime": "Boris Ilić", "prosecna_ocena": 4.5, "broj_ocena": 2}


def test_prosek_autora_uzima_ocene_svih_njegovih_lokacija(napravi_korisnika, napravi_lokaciju):
    autor = napravi_korisnika("autor")
    napravi_lokaciju(autor, ocene=[5, 5])
    napravi_lokaciju(autor, ocene=[3])

    assert top_autori() == [{"ime": "Pera Perić", "prosecna_ocena": 4.33, "broj_ocena": 3}]


def test_kod_istog_proseka_bolji_je_autor_sa_vise_ocena(napravi_korisnika, napravi_lokaciju):
    napravi_lokaciju(napravi_korisnika("autor", ime="Ana"), ocene=[4])
    napravi_lokaciju(napravi_korisnika("autor", ime="Boris"), ocene=[4, 4])

    assert [a["ime"] for a in top_autori()] == ["Boris Perić", "Ana Perić"]


def test_autor_bez_ocena_se_ne_rangira(napravi_korisnika, napravi_lokaciju):
    napravi_lokaciju(napravi_korisnika("autor"))
    assert top_autori() == []


def test_najcesca_vrsta(zabelezi):
    zabelezi("som", "šaran", "smuđ", "šaran")
    assert najcesca_vrsta() == {"vrsta": "šaran", "broj": 2}


def test_najcesca_vrsta_kod_istog_broja_je_prva_po_abecedi(zabelezi):
    zabelezi("som", "smuđ")
    assert najcesca_vrsta() == {"vrsta": "smuđ", "broj": 1}


def test_podaci_za_izvestaj(zabelezi):
    assert podaci_za_izvestaj() == {"top_autori": [], "najcesca_vrsta": None, "ukupno_ulova": 0}
    zabelezi("som", "som", "štuka")
    assert podaci_za_izvestaj()["ukupno_ulova"] == 3
