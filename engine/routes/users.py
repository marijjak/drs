# Profil prijavljenog korisnika i zahtev za ulogu autora (Marija).

from flask import Blueprint, current_app, jsonify, request
from marshmallow import ValidationError
from sqlalchemy.exc import IntegrityError

import auth_veza
from extensions import db
from models.role_request import RoleRequest
from schemas.profil import ProfilSchema
from services.slike import proveri_sliku, sacuvaj_sliku
from services.vreme import utc_iso
from services.zahtevi_uloga import NA_CEKANJU, poruka_za_admine, proveri_moze_da_posalje
from sockets.admin_ws import notify_admins

users_bp = Blueprint("users", __name__, url_prefix="/api/users")

POLJA_PROFILA = ["ime", "prezime", "email", "datum_rodjenja", "pol", "drzava", "ulica", "broj"]


def korisnik_u_dict(korisnik):
    """Javni podaci o korisniku (bez lozinke)."""
    # TODO (Lana): ako User dobije to_dict(), koristiti njega.
    podaci = {"id": korisnik.id, "uloga": korisnik.uloga, "slika": korisnik.slika}
    for polje in POLJA_PROFILA:
        vrednost = getattr(korisnik, polje)
        podaci[polje] = vrednost.isoformat() if polje == "datum_rodjenja" and vrednost else vrednost
    return podaci


@users_bp.get("/me")
@auth_veza.login_required
def moj_profil():
    return jsonify(korisnik_u_dict(auth_veza.trenutni_korisnik()))


@users_bp.put("/me")
@auth_veza.login_required
def izmeni_profil():
    korisnik = auth_veza.trenutni_korisnik()
    try:
        podaci = ProfilSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return jsonify({"greske": e.messages}), 400

    User = auth_veza.user_model()
    zauzet = User.query.filter(User.email == podaci["email"], User.id != korisnik.id).first()
    if zauzet:
        return jsonify({"greske": {"email": ["Ovaj email već koristi drugi korisnik."]}}), 409

    for polje, vrednost in podaci.items():
        setattr(korisnik, polje, vrednost)
    db.session.commit()
    return jsonify(korisnik_u_dict(korisnik))


@users_bp.post("/me/image")
@auth_veza.login_required
def postavi_sliku():
    korisnik = auth_veza.trenutni_korisnik()
    fajl = request.files.get("slika")
    if fajl is None:
        return jsonify({"greska": "Pošaljite sliku u polju 'slika'."}), 400
    sadrzaj = fajl.read()
    try:
        ekstenzija = proveri_sliku(fajl.filename, sadrzaj)
    except ValueError as e:
        return jsonify({"greska": str(e)}), 400

    korisnik.slika = sacuvaj_sliku(sadrzaj, ekstenzija, current_app.config["UPLOAD_FOLDER"])
    db.session.commit()
    return jsonify({"slika": korisnik.slika})


@users_bp.post("/me/role-request")
@auth_veza.login_required
def zatrazi_ulogu_autora():
    korisnik = auth_veza.trenutni_korisnik()
    ima_na_cekanju = (
        RoleRequest.query.filter_by(user_id=korisnik.id, status=NA_CEKANJU).first() is not None
    )
    try:
        proveri_moze_da_posalje(korisnik.uloga, ima_na_cekanju)
    except ValueError as e:
        return jsonify({"greska": str(e)}), 400

    zahtev = RoleRequest(user_id=korisnik.id, na_cekanju_za=korisnik.id)
    db.session.add(zahtev)
    try:
        db.session.commit()
    except IntegrityError:
        # Drugi zahtev je stigao između provere iznad i upisa, pa ga je baza odbila.
        db.session.rollback()
        return jsonify({"greska": "Već imate zahtev koji čeka odluku administratora."}), 400

    # Admini koji imaju otvorenu stranicu sa zahtevima vide ga odmah.
    notify_admins(poruka_za_admine(
        zahtev.id, korisnik.id, f"{korisnik.ime} {korisnik.prezime}", utc_iso(zahtev.datum_zahteva)
    ))
    return jsonify(zahtev.to_dict()), 201
