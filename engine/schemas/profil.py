from datetime import date

from marshmallow import Schema, ValidationError, fields, pre_load, validate, validates

# Polja su ista kao pri registraciji (specifikacija).
POLOVI = ["muski", "zenski"]


def _obavezan_tekst(max_duzina):
    return fields.Str(required=True, validate=[
        validate.Regexp(r"\s*\S", error="Polje ne sme biti prazno."),
        validate.Length(max=max_duzina),
    ])


class ProfilSchema(Schema):
    ime = _obavezan_tekst(50)
    prezime = _obavezan_tekst(50)
    email = fields.Email(required=True, validate=validate.Length(max=120))
    datum_rodjenja = fields.Date(required=True)
    pol = fields.Str(required=True, validate=validate.OneOf(POLOVI))
    drzava = _obavezan_tekst(60)
    ulica = _obavezan_tekst(100)
    broj = _obavezan_tekst(10)

    @pre_load
    def ukloni_razmake(self, data, **kwargs):
        # Lozinka, koju dodaje registracija, čuva se tačno kako je uneta.
        if not isinstance(data, dict):
            return data
        return {
            polje: vrednost.strip() if isinstance(vrednost, str) and polje != "lozinka" else vrednost
            for polje, vrednost in data.items()
        }

    @validates("datum_rodjenja")
    def proveri_datum(self, vrednost, **kwargs):
        if vrednost >= date.today():
            raise ValidationError("Datum rođenja mora biti u prošlosti.")
