# Veza Marijinih ruta sa Laninim User modelom i JWT-om.
#
# Rute za profil i admina ne uvoze User ni JWT direktno, nego idu preko ovog
# fajla. Kad Lana doda User model i JWT, menjaju se samo tri funkcije ispod
# (TODO), a rute ostaju iste. Testovi ove funkcije zamenjuju lažnim (monkeypatch).

from functools import wraps

from flask import jsonify


def user_model():
    """Vraća klasu User."""
    # TODO (Lana): from models.user import User; return User
    raise NotImplementedError("User model još ne postoji (Lana).")


def trenutni_korisnik():
    """Vraća prijavljenog korisnika (iz JWT-a u zaglavlju), ili None."""
    # TODO (Lana): verify_jwt_in_request(); vratiti korisnika po get_jwt_identity()
    raise NotImplementedError("JWT još ne postoji (Lana).")


def korisnik_iz_tokena(token):
    """Za WebSocket: proverava token iz ?token=... i vraća korisnika, ili None."""
    # TODO (Lana): decode_token(token), proveriti crnu listu u Redis-u, vratiti korisnika
    raise NotImplementedError("JWT još ne postoji (Lana).")


def login_required(f):
    @wraps(f)
    def omotac(*args, **kwargs):
        if trenutni_korisnik() is None:
            return jsonify({"greska": "Niste prijavljeni."}), 401
        return f(*args, **kwargs)
    return omotac


def role_required(uloga):
    """Pušta samo korisnika sa datom ulogom; ostali dobijaju 403."""
    # TODO (Lana): ako napraviš svoj role_required, ovde ga samo uvesti.
    def dekorator(f):
        @wraps(f)
        def omotac(*args, **kwargs):
            korisnik = trenutni_korisnik()
            if korisnik is None:
                return jsonify({"greska": "Niste prijavljeni."}), 401
            if korisnik.uloga != uloga:
                return jsonify({"greska": "Nemate pravo pristupa."}), 403
            return f(*args, **kwargs)
        return omotac
    return dekorator
