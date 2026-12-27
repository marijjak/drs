import pytest
from marshmallow import ValidationError

from schemas.zahtevi import OdlukaSchema
from services.slike import proveri_sliku, sacuvaj_sliku

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 10


def test_proveri_sliku_vraca_ekstenziju():
    assert proveri_sliku("a.PNG", PNG) == "png"
    assert proveri_sliku("a.jpeg", b"\xff\xd8\xff\xe0") == "jpg"


def test_proveri_sliku_ogranicenje_velicine():
    with pytest.raises(ValueError):
        proveri_sliku("a.png", PNG, max_velicina=5)


def test_sacuvaj_sliku_pravi_jedinstvena_imena(tmp_path):
    prva = sacuvaj_sliku(PNG, "png", str(tmp_path))
    druga = sacuvaj_sliku(PNG, "png", str(tmp_path))
    assert prva != druga
    assert (tmp_path / prva).read_bytes() == PNG


@pytest.mark.parametrize("razlog", [None, "", " ", 5])
def test_odluka_schema_odbijanje_trazi_razlog(razlog):
    with pytest.raises(ValidationError) as e:
        OdlukaSchema().load({"odluka": "odbijen", "razlog": razlog})
    assert "razlog" in e.value.messages


@pytest.mark.parametrize("odluka", ["da", "", None, "na_cekanju"])
def test_odluka_schema_nepoznata_odluka(odluka):
    with pytest.raises(ValidationError) as e:
        OdlukaSchema().load({"odluka": odluka, "razlog": "razlog"})
    assert "odluka" in e.value.messages


def test_odluka_schema_odobravanje_bez_razloga():
    assert OdlukaSchema().load({"odluka": "odobren"}) == {"odluka": "odobren", "razlog": None}
