from flask import Blueprint
from sqlalchemy import func

from extensions import db
from models.catch import Catch
from models.location import Location
from models.rating import Rating
from models.user import User
from services.vreme import utc_iso

authors_bp = Blueprint("authors", __name__, url_prefix="/api/authors")


@authors_bp.get("/<int:id>")
def profil_autora(id):
    autor = db.session.get(User, id)
    if not autor or autor.uloga != "autor":
        return {"greska": "Autor ne postoji."}, 404

    lokacije = Location.query.filter_by(autor_id=id).order_by(Location.id.desc()).all()
    prosek = (db.session.query(func.avg(Rating.ocena))
              .join(Location, Location.id == Rating.location_id)
              .filter(Location.autor_id == id).scalar())
    rekord = (Catch.query.filter_by(user_id=id)
              .order_by(Catch.tezina_kg.desc(), Catch.id).first())
    return {
        "id": id, "ime": autor.ime, "prezime": autor.prezime, "slika": autor.slika,
        "drzava": autor.drzava, "datum_pridruzivanja": utc_iso(autor.datum_kreiranja),
        "broj_lokacija": len(lokacije),
        "prosecna_ocena": round(float(prosek), 2) if prosek is not None else None,
        "najveci_ulov": rekord.to_dict() if rekord else None,
        "lokacije": [{"id": l.id, "naziv": l.naziv, "tip_vode": l.tip_vode,
                      "slika": l.slika} for l in lokacije],
    }
