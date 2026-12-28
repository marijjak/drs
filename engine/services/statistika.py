# Statistika platforme za administratora.

from sqlalchemy import func

from extensions import db
from models.catch import Catch
from models.favorite import Favorite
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


def top_autori(koliko=5, sa_id=False):
    """Autori sa najboljim prosekom svih ocena svojih lokacija.

    Kod istog proseka prednost ima autor sa više ocena. Autor bez ocena se ne rangira.
    """
    prosek = func.avg(Rating.ocena)
    broj = func.count(Rating.id)
    redovi = (
        db.session.query(User.id, User.ime, User.prezime, prosek, broj)
        .join(Location, Location.autor_id == User.id)
        .join(Rating, Rating.location_id == Location.id)
        .group_by(User.id, User.ime, User.prezime)
        .order_by(prosek.desc(), broj.desc(), User.id)
        .limit(koliko)
    )
    rezultat = []
    for autor_id, ime, prezime, ocena, broj_ocena in redovi:
        autor = {
            "ime": f"{ime} {prezime}",
            "prosecna_ocena": round(float(ocena), 2),
            "broj_ocena": broj_ocena,
        }
        if sa_id:
            autor["id"] = autor_id
        rezultat.append(autor)
    return rezultat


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


def popularne_lokacije(koliko=5):
    # Odvojeni upiti sprečavaju da više omiljenih umnoži broj ocena i obrnuto.
    ocene = (
        db.session.query(Rating.location_id, func.avg(Rating.ocena).label("prosek"),
                         func.count(Rating.id).label("broj"))
        .group_by(Rating.location_id).subquery()
    )
    omiljene = (
        db.session.query(Favorite.location_id, func.count(Favorite.id).label("broj"))
        .group_by(Favorite.location_id).subquery()
    )
    broj_omiljenih = func.coalesce(omiljene.c.broj, 0)
    redovi = (
        db.session.query(Location, ocene.c.prosek, ocene.c.broj, broj_omiljenih)
        .outerjoin(ocene, ocene.c.location_id == Location.id)
        .outerjoin(omiljene, omiljene.c.location_id == Location.id)
        .filter((ocene.c.broj > 0) | (broj_omiljenih > 0))
        .order_by(ocene.c.prosek.desc(), broj_omiljenih.desc(), ocene.c.broj.desc(), Location.id)
        .limit(koliko)
    )
    return [
        {
            "id": lokacija.id, "naziv": lokacija.naziv, "tip_vode": lokacija.tip_vode,
            "slika": lokacija.slika, "autor_id": lokacija.autor_id,
            "prosecna_ocena": round(float(prosek), 2) if prosek is not None else None,
            "broj_ocena": broj or 0, "broj_omiljenih": favorita,
        }
        for lokacija, prosek, broj, favorita in redovi
    ]
