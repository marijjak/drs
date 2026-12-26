from extensions import db


class Catch(db.Model):
    """Ulov koji je korisnik zabeležio na lokaciji (dnevnik ulova)."""

    __tablename__ = "catches"

    id = db.Column(db.Integer, primary_key=True)
    vrsta = db.Column(db.String(80), nullable=False)
    tezina_kg = db.Column(db.Numeric(7, 3), nullable=False)
    duzina_cm = db.Column(db.Numeric(5, 1), nullable=False)
    datum = db.Column(db.Date, nullable=False)
    slika = db.Column(db.String(100))
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    location_id = db.Column(
        db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Brisanjem korisnika ili lokacije brišu se i njihovi ulovi.
    korisnik = db.relationship("User", backref=db.backref("ulovi", cascade="all, delete-orphan"))
    lokacija = db.relationship("Location", backref=db.backref("ulovi", cascade="all, delete-orphan"))

    def to_dict(self):
        return {
            "id": self.id,
            "vrsta": self.vrsta,
            "tezina_kg": float(self.tezina_kg),
            "duzina_cm": float(self.duzina_cm),
            "datum": self.datum.isoformat(),
            "slika": self.slika,
            "user_id": self.user_id,
            "korisnik": f"{self.korisnik.ime} {self.korisnik.prezime}",
            "location_id": self.location_id,
            "lokacija": self.lokacija.naziv,
        }
