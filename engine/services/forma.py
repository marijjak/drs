# Čitanje podataka i slike iz zahteva. Koriste ga rute za lokacije i za ulove.

import json

from flask import current_app, request
from marshmallow import ValidationError

from services.slike import MAX_VELICINA_SLIKE, proveri_sliku, sacuvaj_sliku


def procitaj_podatke():
    """Podaci stižu kao JSON, a kad ima i slike, kao forma sa JSON-om u polju "podaci"."""
    if request.mimetype == "multipart/form-data":
        try:
            podaci = json.loads(request.form.get("podaci", ""))
        except ValueError as e:
            raise ValidationError({"_schema": ["Podaci u formi nisu ispravni."]}) from e
    else:
        podaci = request.get_json(silent=True)
    return {} if podaci is None else podaci


def ucitaj_sliku(poruka_ako_nema=None):
    """Čuva poslatu sliku i vraća njeno ime.

    Kad slika nije poslata, vraća None. Ako je slika obavezna, prosleđuje se
    poruka_ako_nema, pa se umesto toga vraća greška sa tom porukom.
    """
    fajl = request.files.get("slika")
    if not fajl:
        if poruka_ako_nema:
            raise ValidationError({"slika": [poruka_ako_nema]})
        return None
    sadrzaj = fajl.read(MAX_VELICINA_SLIKE + 1)
    try:
        tip = proveri_sliku(fajl.filename, sadrzaj)
    except ValueError as e:
        raise ValidationError({"slika": [str(e)]}) from e
    return sacuvaj_sliku(sadrzaj, tip, current_app.config["UPLOAD_FOLDER"])
