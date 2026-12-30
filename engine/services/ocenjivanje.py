# Upis ocene u bazu i zbirni podaci o ocenama lokacije.

from sqlalchemy.exc import IntegrityError

from extensions import db
from models.rating import Rating
from services.ratings import prosecna_ocena


def _upisi(user_id, location_id, ocena):
    """Menja postojeću ocenu korisnika, a ako je nema, dodaje novu."""
    postojeca = Rating.query.filter_by(user_id=user_id, location_id=location_id).first()
    if postojeca:
        postojeca.ocena = ocena
    else:
        db.session.add(Rating(user_id=user_id, location_id=location_id, ocena=ocena))
    db.session.commit()


def upisi_ocenu(user_id, location_id, ocena):
    try:
        _upisi(user_id, location_id, ocena)
    except IntegrityError:
        # Isti korisnik je istovremeno poslao dve ocene, pa je baza odbila drugi red.
        # Sada ocena već postoji i samo je menjamo.
        db.session.rollback()
        _upisi(user_id, location_id, ocena)


def zbir_ocena(redovi):
    """Prosek i broj ocena za date redove iz tabele ratings."""
    ocene = [red.ocena for red in redovi]
    return {"prosecna_ocena": prosecna_ocena(ocene), "broj_ocena": len(ocene)}
