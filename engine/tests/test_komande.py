from models.user import User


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


def test_init_db_trazi_podatke_za_admina(app, monkeypatch):
    monkeypatch.delenv("ADMIN_EMAIL", raising=False)

    rezultat = app.test_cli_runner().invoke(args=["init-db"])

    assert rezultat.exit_code != 0
    assert "ADMIN_EMAIL" in rezultat.output
