from flask import Flask

from config import Config
from extensions import sock
from routes.admin import admin_bp
from routes.health import health_bp
from routes.uploads import uploads_bp
from routes.users import users_bp
import sockets.admin_ws  # noqa: F401  (registruje WebSocket rutu /ws/admin)


def create_app(config_class=Config):
    """App factory: pravi i vraća novu Flask aplikaciju."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Svaki deo aplikacije je svoj Blueprint
    app.register_blueprint(health_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(uploads_bp)

    # WebSocket (flask-sock)
    sock.init_app(app)

    return app


if __name__ == "__main__":
    app = create_app()
    # 0.0.0.0 = sluša na svim mrežnim interfejsima (potrebno za Docker i više računara)
    app.run(host="0.0.0.0", port=5000, debug=app.config["DEBUG"])
