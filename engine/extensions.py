from flask_sock import Sock
from flask_sqlalchemy import SQLAlchemy

# Ekstenzije se prave ovde, a vezuju za aplikaciju u create_app() (init_app).
# Tako ih svi delovi aplikacije uvoze odavde, bez kružnih importa.
sock = Sock()

# TODO (Lana): db.init_app(app) i SQLALCHEMY_DATABASE_URI (MySQL) idu u kostur.
# Ako i ti dodaš db ovde, ostaviti samo jedan.
db = SQLAlchemy()
