from extensions import db


class Favorite(db.Model):
    """Lokacija koju je korisnik dodao u omiljene."""

    __tablename__ = "favorites"
    # Ista lokacija može samo jednom da bude u omiljenima istog korisnika.
    __table_args__ = (db.UniqueConstraint("user_id", "location_id", name="uq_favorite_korisnik_lokacija"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    location_id = db.Column(
        db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Brisanjem korisnika ili lokacije brišu se i njihovi redovi u omiljenima.
    korisnik = db.relationship("User", backref=db.backref("omiljene", cascade="all, delete-orphan"))
    lokacija = db.relationship("Location", backref=db.backref("omiljene", cascade="all, delete-orphan"))
