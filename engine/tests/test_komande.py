from models.location import Location
from models.user import User
from podaci_za_test import TEST_LOKACIJE
from schemas.location import LocationSchema


def test_init_db_i_seed_mogu_da_se_ponove(app, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "admin@primer.rs")
    monkeypatch.setenv("ADMIN_LOZINKA", "Lozinka123")
    monkeypatch.setenv("TEST_LOZINKA", "Lozinka123")
    pokretac = app.test_cli_runner()

    for _ in range(2):
        assert pokretac.invoke(args=["init-db"]).exit_code == 0
        assert pokretac.invoke(args=["seed"]).exit_code == 0

    uloge = sorted(k.uloga for k in User.query.all())
    assert uloge == ["admin", "autor", "autor", "ribolovac", "ribolovac", "ribolovac"]
    assert Location.query.count() == len(TEST_LOKACIJE) == 6
    assert {lokacija.autor.uloga for lokacija in Location.query.all()} == {"autor"}


def test_lokacije_iz_seeda_prolaze_validaciju():
    for _, podaci in TEST_LOKACIJE:
        assert LocationSchema().validate(podaci) == {}, podaci["naziv"]


def test_probni_mejl(app):
    pokretac = app.test_cli_runner()

    rezultat = pokretac.invoke(args=["probni-mejl", "pera@primer.rs"])
    assert rezultat.exit_code == 0
    assert "SMTP_HOST je prazan" in rezultat.output

    app.config.update(SMTP_HOST="127.0.0.1", SMTP_PORT=1)
    rezultat = pokretac.invoke(args=["probni-mejl", "pera@primer.rs"])
    assert rezultat.exit_code != 0
    assert "Mejl nije poslat" in rezultat.output


def test_init_db_trazi_podatke_za_admina(app, monkeypatch):
    monkeypatch.delenv("ADMIN_EMAIL", raising=False)

    rezultat = app.test_cli_runner().invoke(args=["init-db"])

    assert rezultat.exit_code != 0
    assert "ADMIN_EMAIL" in rezultat.output
