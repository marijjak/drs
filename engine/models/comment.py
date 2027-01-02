from datetime import datetime

from extensions import db
from services.vreme import utc_iso


class Comment(db.Model):
    __tablename__ = "comments"

    id = db.Column(db.Integer, primary_key=True)
    naslov = db.Column(db.String(120), nullable=False)
    tekst = db.Column(db.Text, nullable=False)
    slika = db.Column(db.String(100))
    datum = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"),
                        nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"),
                            nullable=False, index=True)
    korisnik = db.relationship("User", backref=db.backref("komentari", cascade="all, delete-orphan"))
    lokacija = db.relationship("Location", backref=db.backref("komentari", cascade="all, delete-orphan"))

    def to_dict(self):
        return {
            "id": self.id, "naslov": self.naslov, "tekst": self.tekst, "slika": self.slika,
            "datum": utc_iso(self.datum), "location_id": self.location_id, "user_id": self.user_id,
            "korisnik": f"{self.korisnik.ime} {self.korisnik.prezime}",
        }
