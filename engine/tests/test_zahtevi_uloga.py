import pytest

from models.role_request import RoleRequest
from services.zahtevi_uloga import (
    NA_CEKANJU,
    ODBIJEN,
    ODOBREN,
    mejl_o_odluci,
    nova_uloga,
    poruka_za_admine,
    proveri_moze_da_posalje,
)


def test_ribolovac_bez_zahteva_moze_da_posalje():
    assert proveri_moze_da_posalje("ribolovac", ima_zahtev_na_cekanju=False) is None


@pytest.mark.parametrize("uloga", ["autor", "admin"])
def test_samo_ribolovac_moze_da_posalje(uloga):
    with pytest.raises(ValueError):
        proveri_moze_da_posalje(uloga, ima_zahtev_na_cekanju=False)


def test_ne_moze_dva_zahteva_na_cekanju():
    with pytest.raises(ValueError):
        proveri_moze_da_posalje("ribolovac", ima_zahtev_na_cekanju=True)


def test_odobravanje_ne_cuva_razlog():
    zahtev = RoleRequest(status=NA_CEKANJU, na_cekanju_za=7)
    zahtev.odluci(ODOBREN, "nebitno")
    assert (zahtev.status, zahtev.razlog_odbijanja, zahtev.na_cekanju_za) == (ODOBREN, None, None)
    assert zahtev.datum_odluke is not None


def test_odbijanje_cuva_razlog_bez_razmaka():
    zahtev = RoleRequest(status=NA_CEKANJU)
    zahtev.odluci(ODBIJEN, "  Nema dovoljno podataka. ")
    assert (zahtev.status, zahtev.razlog_odbijanja) == (ODBIJEN, "Nema dovoljno podataka.")


@pytest.mark.parametrize("status", [ODOBREN, ODBIJEN])
def test_obradjen_zahtev_ne_moze_ponovo(status):
    zahtev = RoleRequest(status=status)
    with pytest.raises(ValueError):
        zahtev.odluci(ODOBREN)
    assert zahtev.status == status


def test_nova_uloga():
    assert nova_uloga(ODOBREN, "ribolovac") == "autor"
    assert nova_uloga(ODBIJEN, "ribolovac") == "ribolovac"


@pytest.mark.parametrize("status", [ODOBREN, ODBIJEN])
@pytest.mark.parametrize("uloga", ["autor", "admin"])
def test_odluka_ne_spusta_ulogu(status, uloga):
    assert nova_uloga(status, uloga) == uloga


def test_poruka_za_admine():
    assert poruka_za_admine(3, 7, "Pera", "2026-12-16T12:00:00") == {
        "tip": "nov_zahtev_za_ulogu",
        "zahtev_id": 3,
        "korisnik_id": 7,
        "ime": "Pera",
        "vreme": "2026-12-16T12:00:00",
    }


def test_mejl_o_odobrenom_zahtevu():
    naslov, tekst = mejl_o_odluci("Pera", ODOBREN)
    assert naslov == "Zahtev za ulogu autora je odobren"
    assert "Zdravo Pera" in tekst


def test_mejl_o_odbijenom_zahtevu_sadrzi_razlog():
    naslov, tekst = mejl_o_odluci("Pera", ODBIJEN, "Nepotpun profil.")
    assert naslov == "Zahtev za ulogu autora je odbijen"
    assert "Razlog: Nepotpun profil." in tekst
