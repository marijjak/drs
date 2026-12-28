from unittest.mock import Mock

import pytest
from redis.exceptions import ConnectionError

from extensions import uzmi_redis
from services.cache import AUTORI, POPULARNE, invalidate_location_caches, iz_kesa


@pytest.mark.parametrize("podaci", [[], [{"naziv": "Šaran"}]])
def test_drugi_poziv_cita_kes_i_istek_vraca_na_bazu(app, podaci):
    redis = uzmi_redis()
    ucitaj = Mock(return_value=podaci)
    assert iz_kesa(POPULARNE, ucitaj) == podaci
    assert 598 <= redis.ttl(POPULARNE) <= 600
    assert iz_kesa(POPULARNE, ucitaj) == podaci
    ucitaj.assert_called_once_with()
    redis.expireat(POPULARNE, 1)
    assert iz_kesa(POPULARNE, ucitaj) == podaci
    assert ucitaj.call_count == 2


def test_brisanje_ostavlja_prognozu(app):
    redis = uzmi_redis()
    redis.mset({POPULARNE: "[]", AUTORI: "[]", "weather:1": "prognoza"})
    invalidate_location_caches()
    assert redis.exists(POPULARNE, AUTORI) == 0
    assert redis.get("weather:1") == "prognoza"


def test_bez_redisa_podaci_stizu_iz_baze(app, monkeypatch):
    redis = uzmi_redis()
    for metoda in ("get", "delete"):
        monkeypatch.setattr(redis, metoda, Mock(side_effect=ConnectionError()))
    assert iz_kesa(AUTORI, lambda: ["Ana"]) == ["Ana"]
    invalidate_location_caches()
