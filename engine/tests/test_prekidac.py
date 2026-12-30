import fakeredis
import pytest

from services.prekidac import NAJVISE_GRESAKA, Prekidac, PrekidacOtvoren


def ne_radi():
    raise ConnectionError("ne radi")


def test_svaki_servis_ima_svoj_prekidac():
    veza = fakeredis.FakeRedis(decode_responses=True)
    prvi, drugi = Prekidac(veza, "prvi"), Prekidac(veza, "drugi")
    for _ in range(NAJVISE_GRESAKA):
        with pytest.raises(ConnectionError):
            prvi.pozovi(ne_radi, ConnectionError)

    with pytest.raises(PrekidacOtvoren):
        prvi.pozovi(lambda: "odgovor", ConnectionError)
    assert drugi.pozovi(lambda: "odgovor", ConnectionError) == "odgovor"


def test_greska_u_nasem_kodu_se_ne_broji_kao_pad_servisa():
    prekidac = Prekidac(fakeredis.FakeRedis(decode_responses=True), "servis")
    for _ in range(NAJVISE_GRESAKA):
        with pytest.raises(ZeroDivisionError):
            prekidac.pozovi(lambda: 1 / 0, ConnectionError)
    assert not prekidac.otvoren()
