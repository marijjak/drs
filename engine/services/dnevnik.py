# Čitanje ulova iz baze.

from sqlalchemy.orm import joinedload

from models.catch import Catch


def ulovi_od_najnovijeg(**uslovi):
    """Ulovi koji ispunjavaju uslove, npr. user_id=3. Autor i lokacija se učitavaju odmah."""
    return (
        Catch.query.filter_by(**uslovi)
        .options(joinedload(Catch.korisnik), joinedload(Catch.lokacija))
        .order_by(Catch.datum.desc(), Catch.id.desc())
        .all()
    )
