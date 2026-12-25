from datetime import date, datetime, timedelta

from marshmallow import Schema, ValidationError, fields, validate, validates

OBAVEZNO = "Ovo polje je obavezno."


def poruke(neispravno):
    return {"required": OBAVEZNO, "null": OBAVEZNO, "invalid": neispravno}


class VrstaRibe(fields.String):
    """Mala slova i jedan razmak između reči, da se " Šaran" i "šaran" broje kao ista vrsta."""

    def _deserialize(self, value, attr, data, **kwargs):
        return " ".join(super()._deserialize(value, attr, data, **kwargs).lower().split())


def broj(decimala, najvise, jedinica):
    # Zaokruživanje ide pre provere opsega, pa 0.0001 kg ne može da se upiše kao 0.
    return fields.Decimal(
        required=True, places=decimala, error_messages=poruke("Unesite broj."),
        validate=validate.Range(
            min=0, max=najvise, min_inclusive=False,
            error=f"Vrednost mora biti veća od 0 i najviše {najvise} {jedinica}.",
        ),
    )


class CatchSchema(Schema):
    vrsta = VrstaRibe(
        required=True, error_messages=poruke("Vrsta ribe mora biti tekst."),
        validate=validate.Length(min=1, max=80, error="Vrsta ribe mora imati od 1 do 80 znakova."),
    )
    tezina_kg = broj(3, 1000, "kg")
    duzina_cm = broj(1, 1000, "cm")
    datum = fields.Date(required=True, error_messages=poruke("Unesite ispravan datum."))

    @validates("datum")
    def proveri_datum(self, vrednost, **kwargs):
        # Server radi po UTC-u, a kod nas je sat ili dva kasnije, pa bi odmah posle
        # ponoći današnji datum izgledao kao budući.
        danas = (datetime.utcnow() + timedelta(hours=2)).date()
        if vrednost > danas:
            raise ValidationError("Datum ulova ne može biti u budućnosti.")
        if vrednost < date(1900, 1, 1):
            raise ValidationError("Unesite ispravan datum.")
