from marshmallow import Schema, fields, validate

from schemas.profil import ProfilSchema


class RegistracijaSchema(ProfilSchema):
    lozinka = fields.Str(required=True, load_only=True, validate=validate.Length(min=8, max=128))


class PrijavaSchema(Schema):
    email = fields.Str(required=True, validate=validate.Length(min=1, max=120))
    lozinka = fields.Str(required=True, load_only=True, validate=validate.Length(min=1, max=128))
