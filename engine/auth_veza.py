from functools import wraps

from flask import jsonify
from flask_jwt_extended import decode_token, get_jwt_identity, verify_jwt_in_request
from flask_jwt_extended.exceptions import JWTExtendedException
from jwt.exceptions import PyJWTError

from extensions import db
from models.user import User
from services.prijava import je_na_crnoj_listi


def user_model():
    return User


def trenutni_korisnik():
    try:
        verify_jwt_in_request()
    except (JWTExtendedException, PyJWTError):
        return None
    return db.session.get(User, int(get_jwt_identity()))


def korisnik_iz_tokena(token):
    try:
        podaci = decode_token(token)
    except (JWTExtendedException, PyJWTError):
        return None
    if je_na_crnoj_listi(podaci["jti"]):
        return None
    korisnik = db.session.get(User, int(podaci["sub"]))
    db.session.close()
    return korisnik


def login_required(f):
    @wraps(f)
    def omotac(*args, **kwargs):
        if trenutni_korisnik() is None:
            return jsonify({"greska": "Niste prijavljeni."}), 401
        return f(*args, **kwargs)

    return omotac


def role_required(*uloge):
    def dekorator(f):
        @wraps(f)
        def omotac(*args, **kwargs):
            korisnik = trenutni_korisnik()
            if korisnik is None:
                return jsonify({"greska": "Niste prijavljeni."}), 401
            if korisnik.uloga not in uloge:
                return jsonify({"greska": "Nemate pravo pristupa."}), 403
            return f(*args, **kwargs)

        return omotac

    return dekorator
