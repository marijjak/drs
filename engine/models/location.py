from datetime import datetime

from extensions import db
from services.vreme import utc_iso


class Location(db.Model):
    __tablename__ = "locations"

    id = db.Column(db.Integer, primary_key=True)
    autor_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"),
                         nullable=False, index=True)
    autor = db.relationship("User", backref=db.backref("lokacije", cascade="all, delete-orphan"))
    latitude = db.Column(db.Numeric(10, 8), nullable=False)
    longitude = db.Column(db.Numeric(11, 8), nullable=False)
    ciljne_ribe = db.Column(db.JSON, nullable=False)
    tezina = db.Column(db.String(20), nullable=False)
    broj_ribolovaca = db.Column(db.Integer, nullable=False)
    naziv = db.Column(db.String(150), nullable=False)
    tip_vode = db.Column(db.String(80), nullable=False)
    sezona = db.Column(db.String(100), nullable=False)
    doba_dana = db.Column(db.String(100), nullable=False)
    trajanje_izleta = db.Column(db.String(100), nullable=False)
    oprema_mamci = db.Column(db.Text, nullable=False)
    tehnika = db.Column(db.Text, nullable=False)
    nocni_ribolov = db.Column(db.Boolean, nullable=False, default=False)
    besplatno = db.Column(db.Boolean, nullable=False, default=False)
    za_decu = db.Column(db.Boolean, nullable=False, default=False)
    potrebna_dozvola = db.Column(db.Boolean, nullable=False, default=False)
    slika = db.Column(db.String(100))
    datum_kreiranja = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def to_dict(self):
        podaci = {c.name: getattr(self, c.name) for c in self.__table__.columns}
        podaci.update(latitude=float(self.latitude), longitude=float(self.longitude),
                      datum_kreiranja=utc_iso(self.datum_kreiranja))
        return podaci
