from flask import Flask, jsonify
from redis.exceptions import RedisError

from config import Config
from extensions import cors, db, init_redis, jwt, sock
from komande import registruj_komande
from routes.rangiranje import rangiranje_bp
from routes.locations import locations_bp
from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.authors import authors_bp
from routes.comments import comments_bp
from routes.catches import catches_bp
from routes.favorites import favorites_bp
from routes.follows import follows_bp
from routes.forecast import forecast_bp
from routes.health import health_bp
from routes.ratings import ratings_bp
from routes.reports import reports_bp
from routes.uploads import uploads_bp
from routes.users import users_bp
from services.prijava import je_na_crnoj_listi
import sockets.admin_ws  # noqa: F401
import sockets.notifications_ws  # noqa: F401


@jwt.token_in_blocklist_loader
def token_je_odjavljen(_zaglavlje, podaci):
    return je_na_crnoj_listi(podaci["jti"])


def redis_nedostupan(_greska):
    return jsonify({"greska": "Servis trenutno nije dostupan. Pokušajte ponovo."}), 503


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    if not app.config["SECRET_KEY"]:
        raise RuntimeError("Postavi SECRET_KEY u .env.")

    db.init_app(app)
    jwt.init_app(app)
    init_redis(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CLIENT_ORIGINS"]}},
    )
    sock.init_app(app)

    app.register_blueprint(authors_bp)
    app.register_blueprint(comments_bp)
    app.register_blueprint(locations_bp)
    app.register_blueprint(rangiranje_bp)
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(uploads_bp)
    app.register_blueprint(ratings_bp)
    app.register_blueprint(favorites_bp)
    app.register_blueprint(catches_bp)
    app.register_blueprint(forecast_bp)
    app.register_blueprint(follows_bp)

    app.register_error_handler(RedisError, redis_nedostupan)
    registruj_komande(app)

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5000, debug=app.config["DEBUG"])
