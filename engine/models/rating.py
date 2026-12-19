from extensions import db


class Rating(db.Model):
    """Ocena (1-5) koju je korisnik dao lokaciji."""

    __tablename__ = "ratings"
    # Jedan korisnik ima najviše jednu ocenu po lokaciji.
    __table_args__ = (db.UniqueConstraint("user_id", "location_id", name="uq_rating_korisnik_lokacija"),)

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    location_id = db.Column(
        db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ocena = db.Column(db.Integer, nullable=False)

    # Brisanjem korisnika ili lokacije brišu se i njihove ocene.
    korisnik = db.relationship("User", backref=db.backref("ocene", cascade="all, delete-orphan"))
    lokacija = db.relationship("Location", backref=db.backref("ocene", cascade="all, delete-orphan"))
