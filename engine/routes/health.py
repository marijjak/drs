from flask import Blueprint, jsonify

# Blueprint = grupa ruta sa zajedničkim prefiksom (/api)
health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.route("/health", methods=["GET"])
def health():
    # Provera da li je server živ: GET /api/health -> {"status": "ok"}
    return jsonify({"status": "ok"}), 200
