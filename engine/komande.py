import os
from datetime import date

import click

from extensions import db
from models.user import User
from services.zahtevi_uloga import ULOGA_ADMIN, ULOGA_AUTOR, ULOGA_RIBOLOVAC

TEST_KORISNICI = [
    ("Milan", "Jovanović", "autor1@primer.rs", date(1985, 3, 12), "muski", "Dunavska", "14", ULOGA_AUTOR),
    ("Jelena", "Nikolić", "autor2@primer.rs", date(1990, 7, 25), "zenski", "Zmaj Jovina", "3", ULOGA_AUTOR),
    ("Petar", "Ilić", "ribolovac1@primer.rs", date(1998, 11, 2), "muski", "Glavna", "21a", ULOGA_RIBOLOVAC),
    ("Ana", "Savić", "ribolovac2@primer.rs", date(2001, 1, 30), "zenski", "Futoška", "8", ULOGA_RIBOLOVAC),
    ("Nikola", "Popović", "ribolovac3@primer.rs", date(1979, 9, 17), "muski", "Cara Dušana", "45", ULOGA_RIBOLOVAC),
]


def _dodaj(ime, prezime, email, rodjen, pol, ulica, broj, uloga, lozinka):
    if User.query.filter_by(email=email.strip().lower()).first():
        return False
    korisnik = User(
        ime=ime, prezime=prezime, email=email, datum_rodjenja=rodjen, pol=pol,
        drzava="Srbija", ulica=ulica, broj=broj, uloga=uloga,
    )
    korisnik.postavi_lozinku(lozinka)
    db.session.add(korisnik)
    return True


def _obavezno(ime):
    vrednost = os.environ.get(ime)
    if not vrednost:
        raise click.ClickException(f"Postavi {ime} u .env.")
    return vrednost


def registruj_komande(app):
    @app.cli.command("init-db")
    def init_db():
        db.create_all()
        dodat = _dodaj(
            "Admin", "Admin", _obavezno("ADMIN_EMAIL"), date(1990, 1, 1), "muski",
            "Trg Dositeja Obradovića", "6", ULOGA_ADMIN, _obavezno("ADMIN_LOZINKA"),
        )
        db.session.commit()
        click.echo("Tabele su spremne." + (" Admin nalog je napravljen." if dodat else ""))

    @app.cli.command("seed")
    def seed():
        lozinka = _obavezno("TEST_LOZINKA")
        broj = sum(_dodaj(*podaci, lozinka) for podaci in TEST_KORISNICI)
        db.session.commit()
        click.echo(f"Dodato test korisnika: {broj}.")
