# Zajednička podešavanja za testove Marijinih ruta.
#
# Dok Lana ne doda pravi User model i JWT, ovde postoji privremeni TestUser
# (tabela "users") i lažna prijava: test sam bira ko je "prijavljen".
# TODO (Lana): kad stigne pravi User, obrisati TestUser i koristiti njega.

from datetime import date

import pytest

import auth_veza
from app import create_app
from config import Config
from extensions import db


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"  # samo za testove


class TestUser(db.Model):
    __tablename__ = "users"
    __test__ = False  # da pytest ne misli da je ovo klasa sa testovima

    id = db.Column(db.Integer, primary_key=True)
    ime = db.Column(db.String(50), nullable=False)
    prezime = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    datum_rodjenja = db.Column(db.Date)
    pol = db.Column(db.String(10))
    drzava = db.Column(db.String(60))
    ulica = db.Column(db.String(100))
    broj = db.Column(db.String(10))
    uloga = db.Column(db.String(20), nullable=False, default="ribolovac")
    slika = db.Column(db.String(255))


@pytest.fixture
def app(tmp_path, monkeypatch):
    TestConfig.UPLOAD_FOLDER = str(tmp_path / "uploads")
    app = create_app(TestConfig)
    if "sqlalchemy" not in app.extensions:  # TODO (Lana): ovo radi create_app
        db.init_app(app)
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def prijava(monkeypatch):
    """prijava(korisnik) glumi da je korisnik prijavljen; prijava(None) = niko."""
    stanje = {"id": None}
    monkeypatch.setattr(auth_veza, "user_model", lambda: TestUser)
    monkeypatch.setattr(
        auth_veza, "trenutni_korisnik",
        lambda: db.session.get(TestUser, stanje["id"]) if stanje["id"] else None,
    )

    def prijavi(korisnik):
        stanje["id"] = korisnik.id if korisnik else None

    return prijavi


@pytest.fixture
def napravi_korisnika(app):
    brojac = {"n": 0}

    def napravi(uloga="ribolovac", **polja):
        brojac["n"] += 1
        podaci = dict(
            ime="Pera", prezime="Perić", email=f"korisnik{brojac['n']}@primer.rs",
            datum_rodjenja=date(1995, 5, 17), pol="muski", drzava="Srbija",
            ulica="Glavna", broj="12", uloga=uloga,
        )
        podaci.update(polja)
        korisnik = TestUser(**podaci)
        db.session.add(korisnik)
        db.session.commit()
        return korisnik

    return napravi


@pytest.fixture
def client(app):
    return app.test_client()
