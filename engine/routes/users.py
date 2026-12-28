# Profil prijavljenog korisnika i zahtev za ulogu autora.

from flask import Blueprint, current_app, jsonify, request
from marshmallow import ValidationError
from sqlalchemy.exc import IntegrityError

import auth_veza
from extensions import db
from models.role_request import RoleRequest
from schemas.profil import ProfilSchema
from services.cache import invalidate_location_caches
from services.forma import ucitaj_sliku
from services.korisnici import korisnik_u_dict
from services.slike import obrisi_slike
from services.vreme import utc_iso
from services.zahtevi_uloga import NA_CEKANJU, poruka_za_admine, proveri_moze_da_posalje
from sockets.admin_ws import notify_admins

users_bp = Blueprint("users", __name__, url_prefix="/api/users")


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

    ime = (korisnik.ime, korisnik.prezime)
    for polje, vrednost in podaci.items():
        setattr(korisnik, polje, vrednost)
    try:
        db.session.commit()
    except IntegrityError:
        # Email je jedino jedinstveno polje profila.
        db.session.rollback()
        return jsonify({"greske": {"email": ["Ovaj email već koristi drugi korisnik."]}}), 409
    if ime != (korisnik.ime, korisnik.prezime):
        invalidate_location_caches()
    return jsonify(korisnik_u_dict(korisnik))


@users_bp.post("/me/image")
@auth_veza.login_required
def postavi_sliku():
    korisnik = auth_veza.trenutni_korisnik()
    stara = korisnik.slika
    try:
        korisnik.slika = ucitaj_sliku("Izaberite fotografiju.")
    except ValidationError as e:
        return jsonify({"greske": e.messages}), 400

    db.session.commit()
    obrisi_slike([stara], current_app.config["UPLOAD_FOLDER"])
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
