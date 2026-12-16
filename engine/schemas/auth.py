from marshmallow import Schema, fields, pre_load, validate

from schemas.profil import ProfilSchema


class RegistracijaSchema(ProfilSchema):
    lozinka = fields.Str(required=True, load_only=True, validate=validate.Length(min=8, max=128))

    @pre_load
    def ukloni_razmake(self, data, **kwargs):
        if not isinstance(data, dict):
            return data
        return {
            polje: vrednost.strip() if isinstance(vrednost, str) and polje != "lozinka" else vrednost
            for polje, vrednost in data.items()
        }


class PrijavaSchema(Schema):
    email = fields.Str(required=True, validate=validate.Length(min=1, max=120))
    lozinka = fields.Str(required=True, load_only=True, validate=validate.Length(min=1, max=128))
