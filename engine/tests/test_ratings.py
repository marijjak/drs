import pytest

from services.ratings import prosecna_ocena, validiraj_ocenu


@pytest.mark.parametrize("ocena", [1, 2, 3, 4, 5])
def test_ispravna_ocena_prolazi(ocena):
    assert validiraj_ocenu(ocena) == ocena


@pytest.mark.parametrize("ocena", [0, 6, -1, 100])
def test_ocena_van_opsega_se_odbija(ocena):
    with pytest.raises(ValueError):
        validiraj_ocenu(ocena)


@pytest.mark.parametrize("ocena", [3.5, "4", "abc", None, True, [5]])
def test_ocena_koja_nije_ceo_broj_se_odbija(ocena):
    with pytest.raises(ValueError):
        validiraj_ocenu(ocena)


def test_prosecna_ocena():
    assert prosecna_ocena([5, 4, 4]) == 4.33


def test_prosecna_ocena_bez_ocena_je_none():
    assert prosecna_ocena([]) is None
