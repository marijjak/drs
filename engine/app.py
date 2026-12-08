from flask import Flask

from config import Config
from routes.health import health_bp


def create_app(config_class=Config):
    """App factory: pravi i vraća novu Flask aplikaciju."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Svaki deo aplikacije je svoj Blueprint
    app.register_blueprint(health_bp)

    return app


if __name__ == "__main__":
    app = create_app()
    # 0.0.0.0 = sluša na svim mrežnim interfejsima (potrebno za Docker i više računara)
    app.run(host="0.0.0.0", port=5000, debug=app.config["DEBUG"])
