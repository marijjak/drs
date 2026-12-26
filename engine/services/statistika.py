# Statistika platforme za administratora.

from sqlalchemy import func

from extensions import db
from models.catch import Catch
from models.location import Location
from models.rating import Rating
from models.user import User
from services.zahtevi_uloga import ULOGA_AUTOR, ULOGA_RIBOLOVAC


def brojevi_platforme():
    autori = User.query.filter_by(uloga=ULOGA_AUTOR).count()
    ribolovci = User.query.filter_by(uloga=ULOGA_RIBOLOVAC).count()
    return {
        "korisnici": autori + ribolovci,
        "autori": autori,
        "ribolovci": ribolovci,
        "lokacije": Location.query.count(),
    }


def top_autori(koliko=5):
    """Autori sa najboljim prosekom svih ocena svojih lokacija.

    Kod istog proseka prednost ima autor sa više ocena. Autor bez ocena se ne rangira.
    """
    prosek = func.avg(Rating.ocena)
    broj = func.count(Rating.id)
    redovi = (
        db.session.query(User.ime, User.prezime, prosek, broj)
        .join(Location, Location.autor_id == User.id)
        .join(Rating, Rating.location_id == Location.id)
        .group_by(User.id, User.ime, User.prezime)
        .order_by(prosek.desc(), broj.desc(), User.id)
        .limit(koliko)
    )
    return [
        {"ime": f"{ime} {prezime}", "prosecna_ocena": round(float(ocena), 2), "broj_ocena": broj_ocena}
        for ime, prezime, ocena, broj_ocena in redovi
    ]


def najcesca_vrsta():
    """Najčešće ulovljena vrsta ribe, ili None ako ulova nema."""
    broj = func.count(Catch.id)
    red = (
        db.session.query(Catch.vrsta, broj)
        .group_by(Catch.vrsta)
        .order_by(broj.desc(), Catch.vrsta)
        .first()
    )
    return {"vrsta": red[0], "broj": red[1]} if red else None


def podaci_za_izvestaj():
    return {
        "top_autori": top_autori(),
        "najcesca_vrsta": najcesca_vrsta(),
        "ukupno_ulova": Catch.query.count(),
    }
