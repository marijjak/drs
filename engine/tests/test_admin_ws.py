import json

import pytest

from sockets import admin_ws


class LazniSocket:
    """Zamena za pravi WebSocket: samo pamti šta mu je poslato."""

    def __init__(self, pukao=False):
        self.poslato = []
        self.pukao = pukao

    def send(self, poruka):
        if self.pukao:
            raise ConnectionError("socket zatvoren")
        self.poslato.append(poruka)


def test_notify_admins_salje_json_svim_adminima():
    a, b = LazniSocket(), LazniSocket()
    admin_ws.admin_sockets[:] = [a, b]

    admin_ws.notify_admins({"tip": "nov_zahtev", "user_id": 7})

    for s in (a, b):
        assert [json.loads(p) for p in s.poslato] == [{"tip": "nov_zahtev", "user_id": 7}]


def test_notify_admins_izbacuje_zatvoren_socket():
    dobar, pukao = LazniSocket(), LazniSocket(pukao=True)
    admin_ws.admin_sockets[:] = [dobar, pukao]

    admin_ws.notify_admins({"tip": "nov_zahtev"})

    assert admin_ws.admin_sockets == [dobar]


def test_ruta_ws_admin_postoji():
    from app import create_app

    rute = [r.rule for r in create_app().url_map.iter_rules()]

    assert "/ws/admin" in rute


class LazniKorisnik:
    def __init__(self, uloga):
        self.uloga = uloga


@pytest.mark.parametrize("uloga, ocekivano", [("admin", True), ("autor", False), ("ribolovac", False)])
def test_ws_admin_pusta_samo_admina(monkeypatch, uloga, ocekivano):
    import auth_veza
    monkeypatch.setattr(auth_veza, "korisnik_iz_tokena", lambda token: LazniKorisnik(uloga))
    assert admin_ws.je_admin_token("neki-token") is ocekivano


def test_ws_admin_odbija_bez_tokena_ili_sa_losim_tokenom(monkeypatch):
    import auth_veza
    monkeypatch.setattr(auth_veza, "korisnik_iz_tokena", lambda token: None)
    assert admin_ws.je_admin_token(None) is False
    assert admin_ws.je_admin_token("") is False
    assert admin_ws.je_admin_token("los-token") is False
