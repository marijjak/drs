import io

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20


def test_postavljena_slika_moze_da_se_preuzme(client, prijava, napravi_korisnika):
    prijava(napravi_korisnika())
    ime = client.post(
        "/api/users/me/image", data={"slika": (io.BytesIO(PNG), "slika.png")},
        content_type="multipart/form-data",
    ).json["slika"]

    odgovor = client.get(f"/uploads/{ime}")

    assert odgovor.status_code == 200
    assert odgovor.mimetype == "image/png"
    assert odgovor.data == PNG


def test_nepostojeca_slika_vraca_404(client):
    assert client.get("/uploads/nema-je.png").status_code == 404


def test_ne_moze_da_se_izadje_iz_uploads_foldera(client, app, tmp_path):
    (tmp_path / "uploads").mkdir()
    (tmp_path / "tajna.txt").write_text("tajna")

    for putanja in ["/uploads/../tajna.txt", "/uploads/..%2Ftajna.txt", "/uploads/..%5Ctajna.txt"]:
        assert client.get(putanja).status_code == 404
