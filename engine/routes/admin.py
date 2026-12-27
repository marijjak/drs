# Administratorske rute: statistika, korisnici i zahtevi za ulogu autora.

from datetime import datetime

from flask import Blueprint, current_app, jsonify, request
from marshmallow import ValidationError

import auth_veza
from extensions import db
from models.role_request import RoleRequest
from models.user import User
from routes.users import korisnik_u_dict
from schemas.zahtevi import OdlukaSchema
from services.cache import invalidate_location_caches
from services.email import send_email
from services.slike import obrisi_slike
from services.statistika import brojevi_platforme
from services.zahtevi_uloga import ULOGA_ADMIN, mejl_o_odluci, nova_uloga, obradi_odluku

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def slike_korisnika(korisnik):
    """Imena svih slika koje ostaju bez vlasnika kad se korisnik obriše."""
    # Sa lokacijama se brišu i ulovi drugih korisnika na njima.
    ulovi = korisnik.ulovi + [ulov for lokacija in korisnik.lokacije for ulov in lokacija.ulovi]
    return [zapis.slika for zapis in (korisnik, *korisnik.lokacije, *ulovi)]


@admin_bp.get("/stats")
@auth_veza.role_required(ULOGA_ADMIN)
def statistika():
    return jsonify(brojevi_platforme())


@admin_bp.get("/users")
@auth_veza.role_required(ULOGA_ADMIN)
def svi_korisnici():
    return jsonify([korisnik_u_dict(k) for k in User.query.order_by(User.id).all()])


@admin_bp.delete("/users/<int:user_id>")
@auth_veza.role_required(ULOGA_ADMIN)
def obrisi_korisnika(user_id):
    if user_id == auth_veza.trenutni_korisnik().id:
        return jsonify({"greska": "Ne možete obrisati sopstveni nalog."}), 400
    korisnik = db.session.get(User, user_id)
    if korisnik is None:
        return jsonify({"greska": "Korisnik ne postoji."}), 404

    slike = slike_korisnika(korisnik)
    RoleRequest.query.filter_by(user_id=user_id).delete()
    # Lokacije i ulovi se brišu kaskadno, preko veza Location.autor i Catch.korisnik.
    db.session.delete(korisnik)
    db.session.commit()
    invalidate_location_caches()
    obrisi_slike(slike, current_app.config["UPLOAD_FOLDER"])
    return "", 204


@admin_bp.get("/role-requests")
@auth_veza.role_required(ULOGA_ADMIN)
def zahtevi_za_ulogu():
    """Lista zahteva; ?status=na_cekanju vraća samo one koji čekaju odluku."""
    upit = db.session.query(RoleRequest, User).join(User, User.id == RoleRequest.user_id)
    status = request.args.get("status")
    if status:
        upit = upit.filter(RoleRequest.status == status)
    return jsonify([
        {**zahtev.to_dict(), "ime": f"{korisnik.ime} {korisnik.prezime}", "email": korisnik.email}
        for zahtev, korisnik in upit.order_by(RoleRequest.datum_zahteva.desc())
    ])


@admin_bp.put("/role-requests/<int:zahtev_id>")
@auth_veza.role_required(ULOGA_ADMIN)
def odluci_o_zahtevu(zahtev_id):
    # Zaključava red do commita, da dva admina ne odluče istovremeno o istom zahtevu.
    zahtev = db.session.get(RoleRequest, zahtev_id, with_for_update=True)
    if zahtev is None:
        return jsonify({"greska": "Zahtev ne postoji."}), 404
    try:
        podaci = OdlukaSchema().load(request.get_json(silent=True) or {})
        status, razlog = obradi_odluku(zahtev.status, podaci["odluka"], podaci["razlog"])
    except ValidationError as e:
        return jsonify({"greske": e.messages}), 400
    except ValueError as e:
        return jsonify({"greska": str(e)}), 400

    zahtev.status = status
    zahtev.na_cekanju_za = None
    zahtev.razlog_odbijanja = razlog
    zahtev.datum_odluke = datetime.utcnow()
    korisnik = db.session.get(User, zahtev.user_id)
    korisnik.uloga = nova_uloga(status, korisnik.uloga)
    db.session.commit()
    send_email(korisnik.email, *mejl_o_odluci(korisnik.ime, status, razlog))
    return jsonify(zahtev.to_dict())
