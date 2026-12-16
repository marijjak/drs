from datetime import datetime

from extensions import db
from services.zahtevi_uloga import NA_CEKANJU


class RoleRequest(db.Model):
    """Zahtev ribolovca da dobije ulogu autora."""

    __tablename__ = "role_requests"

    id = db.Column(db.Integer, primary_key=True)
    # TODO (Lana): proveriti da se tabela korisnika zove "users"
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status = db.Column(db.String(20), nullable=False, default=NA_CEKANJU)
    razlog_odbijanja = db.Column(db.String(500))
    datum_zahteva = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    datum_odluke = db.Column(db.DateTime)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "status": self.status,
            "razlog_odbijanja": self.razlog_odbijanja,
            "datum_zahteva": self.datum_zahteva.isoformat() if self.datum_zahteva else None,
            "datum_odluke": self.datum_odluke.isoformat() if self.datum_odluke else None,
        }
