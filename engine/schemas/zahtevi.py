from marshmallow import Schema, ValidationError, fields, validate, validates_schema

from services.zahtevi_uloga import ODBIJEN, ODOBREN


class OdlukaSchema(Schema):
    """Telo za PUT /api/admin/role-requests/<id>."""

    odluka = fields.Str(required=True, validate=validate.OneOf([ODOBREN, ODBIJEN]))
    razlog = fields.Str(load_default=None, allow_none=True, validate=validate.Length(max=500))

    @validates_schema
    def razlog_kod_odbijanja(self, data, **kwargs):
        razlog = data.get("razlog")
        if data.get("odluka") == ODBIJEN and (razlog is None or not razlog.strip()):
            raise ValidationError("Za odbijanje zahteva mora se navesti razlog.", "razlog")
