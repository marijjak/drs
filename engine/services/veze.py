# Veza korisnika i lokacije: omiljene i praćenje.
#
# Radi sa svakim modelom koji ima user_id i location_id i dozvoljava samo jedan takav par.

from sqlalchemy.exc import IntegrityError

from extensions import db


def postoji_veza(model, user_id, location_id):
    return model.query.filter_by(user_id=user_id, location_id=location_id).first() is not None


def dodaj_vezu(model, user_id, location_id):
    """Dodaje vezu ako je nema. Vraća False kad je već postojala."""
    if postoji_veza(model, user_id, location_id):
        return False
    db.session.add(model(user_id=user_id, location_id=location_id))
    try:
        db.session.commit()
    except IntegrityError:
        # Dupli klik: prvi zahtev je već upisao vezu, pa nema šta da se menja.
        db.session.rollback()
    return True


def ukloni_vezu(model, user_id, location_id):
    model.query.filter_by(user_id=user_id, location_id=location_id).delete()
    db.session.commit()
