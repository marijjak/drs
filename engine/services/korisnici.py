# Podaci o korisniku za klijenta i brisanje naloga.

from flask import current_app

from extensions import db
from models.role_request import RoleRequest
from schemas.profil import ProfilSchema
from services.cache import invalidate_location_caches
from services.slike import obrisi_slike


def korisnik_u_dict(korisnik):
    """Podaci o korisniku koji se šalju klijentu (bez lozinke)."""
    return {
        "id": korisnik.id,
        "uloga": korisnik.uloga,
        "slika": korisnik.slika,
        **ProfilSchema().dump(korisnik),
    }


def _slike_naloga(korisnik):
    """Imena svih slika koje ostaju bez vlasnika kad se korisnik obriše."""
    # Sa lokacijama se brišu i ulovi drugih korisnika na njima.
    ulovi = korisnik.ulovi + [ulov for lokacija in korisnik.lokacije for ulov in lokacija.ulovi]
    komentari = korisnik.komentari + [k for l in korisnik.lokacije for k in l.komentari]
    return [zapis.slika for zapis in (korisnik, *korisnik.lokacije, *ulovi, *komentari)]


def obrisi_nalog(korisnik):
    """Briše korisnika, sve što je objavio i njegove slike sa diska."""
    slike = _slike_naloga(korisnik)
    RoleRequest.query.filter_by(user_id=korisnik.id).delete()
    # Lokacije i ulovi se brišu kaskadno, preko veza Location.autor i Catch.korisnik.
    db.session.delete(korisnik)
    db.session.commit()
    invalidate_location_caches()
    obrisi_slike(slike, current_app.config["UPLOAD_FOLDER"])
