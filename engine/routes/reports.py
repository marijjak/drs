# PDF izveštaji za administratora.

from flask import Blueprint, jsonify, send_file

import auth_veza
from services.izvestaj import GOTOV, U_OBRADI, pokreni_izvestaj, putanja_izvestaja, status_izvestaja
from services.statistika import podaci_za_izvestaj
from services.zahtevi_uloga import ULOGA_ADMIN

reports_bp = Blueprint("reports", __name__, url_prefix="/api/admin/reports")


@reports_bp.post("")
@auth_veza.role_required(ULOGA_ADMIN)
def napravi_izvestaj():
    report_id = pokreni_izvestaj(podaci_za_izvestaj())
    return jsonify({"report_id": report_id, "status": U_OBRADI}), 202


@reports_bp.get("/<report_id>")
@auth_veza.role_required(ULOGA_ADMIN)
def stanje_izvestaja(report_id):
    status = status_izvestaja(report_id)
    if status is None:
        return jsonify({"greska": "Izveštaj ne postoji ili je istekao."}), 404
    return jsonify({"report_id": report_id, "status": status})


@reports_bp.get("/<report_id>/pdf")
@auth_veza.role_required(ULOGA_ADMIN)
def preuzmi_izvestaj(report_id):
    if status_izvestaja(report_id) != GOTOV:
        return jsonify({"greska": "Izveštaj nije spreman."}), 404
    return send_file(putanja_izvestaja(report_id), as_attachment=True, download_name="izvestaj.pdf")
