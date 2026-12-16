from datetime import date

from marshmallow import Schema, ValidationError, fields, validate, validates

# Polja su ista kao pri registraciji (specifikacija).
# TODO (Lana): uskladiti imena polja i vrednosti za pol sa User modelom i
# registracijom; najbolje da registracija i izmena profila koriste istu šemu.
POLOVI = ["muski", "zenski"]


class ProfilSchema(Schema):
    ime = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    prezime = fields.Str(required=True, validate=validate.Length(min=1, max=50))
    email = fields.Email(required=True, validate=validate.Length(max=120))
    datum_rodjenja = fields.Date(required=True)
    pol = fields.Str(required=True, validate=validate.OneOf(POLOVI))
    drzava = fields.Str(required=True, validate=validate.Length(min=1, max=60))
    ulica = fields.Str(required=True, validate=validate.Length(min=1, max=100))
    broj = fields.Str(required=True, validate=validate.Length(min=1, max=10))

    @validates("datum_rodjenja")
    def proveri_datum(self, vrednost, **kwargs):
        if vrednost >= date.today():
            raise ValidationError("Datum rođenja mora biti u prošlosti.")

    @validates("ime")
    def proveri_ime(self, vrednost, **kwargs):
        if not vrednost.strip():
            raise ValidationError("Ime ne sme biti prazno.")

    @validates("prezime")
    def proveri_prezime(self, vrednost, **kwargs):
        if not vrednost.strip():
            raise ValidationError("Prezime ne sme biti prazno.")
