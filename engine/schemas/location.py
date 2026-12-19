from marshmallow import Schema, ValidationError, fields, validate


class Tekst(fields.String):
    def _deserialize(self, value, attr, data, **kwargs):
        return super()._deserialize(value, attr, data, **kwargs).strip()


def tekst(duzina):
    return Tekst(required=True, validate=validate.Length(min=1, max=duzina))


class Oznaka(fields.Boolean):
    def _deserialize(self, value, attr, data, **kwargs):
        if not isinstance(value, bool):
            raise ValidationError("Oznaka mora biti true ili false.")
        return value


class LocationSchema(Schema):
    naziv = tekst(150)
    tip_vode = Tekst(required=True, validate=validate.OneOf(
        ["reka", "jezero", "kanal", "more", "šljunčara", "potok", "bara", "ribnjak", "ostalo"],
        error="Izaberite tip vode sa liste.",
    ))
    sezona = tekst(100)
    doba_dana = tekst(100)
    trajanje_izleta = tekst(100)
    oprema_mamci = tekst(4000)
    tehnika = tekst(4000)
    latitude = fields.Decimal(required=True, validate=validate.Range(-90, 90))
    longitude = fields.Decimal(required=True, validate=validate.Range(-180, 180))
    ciljne_ribe = fields.List(tekst(80), required=True, validate=validate.Length(min=1))
    tezina = fields.String(required=True, validate=validate.OneOf(["početnik", "srednji", "napredni"]))
    broj_ribolovaca = fields.Integer(required=True, strict=True,
                                    validate=validate.Range(1, 2147483647))
    nocni_ribolov = Oznaka(load_default=False)
    besplatno = Oznaka(load_default=False)
    za_decu = Oznaka(load_default=False)
    potrebna_dozvola = Oznaka(load_default=False)
