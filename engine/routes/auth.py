from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt
from marshmallow import ValidationError
from sqlalchemy.exc import IntegrityError

import auth_veza
from extensions import db
from models.user import User
from routes.users import korisnik_u_dict
from schemas.auth import PrijavaSchema, RegistracijaSchema
from services.prijava import (
    obrisi_neuspehe,
    preostala_blokada,
    stavi_na_crnu_listu,
    zabelezi_neuspeh,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _email_zauzet():
    return jsonify({"greske": {"email": ["Već postoji nalog sa ovim emailom."]}}), 409


def _blokiran(sekundi):
    odgovor = jsonify({
        "greska": "Previše neuspešnih pokušaja. Prijava je privremeno blokirana.",
        "preostalo_sekundi": sekundi,
    })
    odgovor.headers["Retry-After"] = str(sekundi)
    return odgovor, 429


@auth_bp.post("/register")
def registracija():
    try:
        podaci = RegistracijaSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return jsonify({"greske": e.messages}), 400

    lozinka = podaci.pop("lozinka")
    korisnik = User(**podaci)
    if User.query.filter_by(email=korisnik.email).first():
        return _email_zauzet()

    korisnik.postavi_lozinku(lozinka)
    db.session.add(korisnik)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return _email_zauzet()
    return jsonify(korisnik_u_dict(korisnik)), 201


@auth_bp.post("/login")
def prijava():
    try:
        podaci = PrijavaSchema().load(request.get_json(silent=True) or {})
    except ValidationError as e:
        return jsonify({"greske": e.messages}), 400

    email = podaci["email"].strip().lower()
    blokada = preostala_blokada(email)
    if blokada:
        return _blokiran(blokada)

    korisnik = User.query.filter_by(email=email).first()
    if korisnik is None or not korisnik.proveri_lozinku(podaci["lozinka"]):
        preostalo = zabelezi_neuspeh(email)
        if preostalo == 0:
            return _blokiran(preostala_blokada(email))
        return jsonify({
            "greska": "Pogrešan email ili lozinka.",
            "preostalo_pokusaja": preostalo,
        }), 401

    obrisi_neuspehe(email)
    token = create_access_token(
        identity=str(korisnik.id), additional_claims={"uloga": korisnik.uloga}
    )
    return jsonify({"token": token, "korisnik": korisnik_u_dict(korisnik)})


@auth_bp.post("/logout")
@auth_veza.login_required
def odjava():
    token = get_jwt()
    stavi_na_crnu_listu(token["jti"], token["exp"])
    return "", 204
