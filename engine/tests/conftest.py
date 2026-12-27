import os
import threading
from datetime import date

os.environ.setdefault("SECRET_KEY", "samo-za-testove-dovoljno-dugacak-kljuc")

import fakeredis
import pytest
import redis
from fakeredis import TcpFakeServer

import auth_veza
from app import create_app
from config import Config
from extensions import db
from models.user import User

LOZINKA = "Lozinka123"


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.environ.get("TEST_DATABASE_URL", "sqlite:///:memory:")
    SMTP_HOST = ""


@pytest.fixture
def app(tmp_path):
    TestConfig.UPLOAD_FOLDER = str(tmp_path / "uploads")
    TestConfig.REPORT_FOLDER = str(tmp_path / "izvestaji")
    app = create_app(TestConfig)
    app.extensions["redis"] = fakeredis.FakeRedis(decode_responses=True)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def pravi_redis(app):
    """Redis na pravom portu, jer mu zaseban proces pristupa preko mreže."""
    server = TcpFakeServer(("127.0.0.1", 0), server_type="redis")
    # Veze ostaju otvorene i posle testa, pa bi server_close() inače čekao zauvek.
    server.daemon_threads = True
    nit = threading.Thread(target=server.serve_forever, daemon=True)
    nit.start()
    app.config["REDIS_URL"] = f"redis://127.0.0.1:{server.server_address[1]}/0"
    app.extensions["redis"] = redis.from_url(app.config["REDIS_URL"], decode_responses=True)
    yield app.extensions["redis"]
    server.shutdown()
    server.server_close()


@pytest.fixture
def prijava(monkeypatch):
    stanje = {"id": None}
    monkeypatch.setattr(
        auth_veza, "trenutni_korisnik",
        lambda: db.session.get(User, stanje["id"]) if stanje["id"] else None,
    )

    def prijavi(korisnik):
        stanje["id"] = korisnik.id if korisnik else None

    return prijavi


@pytest.fixture
def napravi_korisnika(app):
    brojac = {"n": 0}

    def napravi(uloga="ribolovac", lozinka=LOZINKA, **polja):
        brojac["n"] += 1
        podaci = dict(
            ime="Pera", prezime="Perić", email=f"korisnik{brojac['n']}@primer.rs",
            datum_rodjenja=date(1995, 5, 17), pol="muski", drzava="Srbija",
            ulica="Glavna", broj="12", uloga=uloga,
        )
        podaci.update(polja)
        korisnik = User(**podaci)
        korisnik.postavi_lozinku(lozinka)
        db.session.add(korisnik)
        db.session.commit()
        return korisnik

    return napravi


@pytest.fixture
def client(app):
    return app.test_client()
