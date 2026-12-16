# Pravila projekta

Platforma za razmenu ribolovnih lokacija i ulova. Pokretanje i testovi su opisani u `README.md`.

## Tehnologije

- Engine: Python 3.9, Flask, SQLAlchemy, Marshmallow 3, MySQL, Redis, flask-sock, flask-jwt-extended.
- Client: React, Vite, react-router-dom, axios, običan CSS.
- Procesi: samo `multiprocessing` (`Process`, `Pool`, `Queue`), bez Celery-ja.
- Ne dodavati nove biblioteke bez dogovora sa timom.

## Struktura

- `engine/routes`: jedan Blueprint po celini, registruje se u `app.py`.
- `engine/models`, `engine/schemas`, `engine/services`: modeli, validacija i logika bez ruta.
- `engine/extensions.py`: `db`, `jwt`, `sock` i `uzmi_redis()`.
- `client/src/pages`, `components`, `context`, `api`.

## Dogovori

- Prijavljen korisnik: `auth_veza.trenutni_korisnik()`. Zaštita ruta: `@auth_veza.login_required` i `@auth_veza.role_required("autor", "admin")`, ispod dekoratora rute.
- Uloge: `ribolovac`, `autor`, `admin`.
- Greške: `{"greska": "poruka"}`, a za polja forme `{"greske": {"polje": ["poruka"]}}`.
- Mejl se šalje samo preko `services.email.send_email`.
- Klijent zove API preko `posaljiZahtev` iz `api/klijent.js`. Nove stranice se dodaju u `App.jsx`.
- Validacija je obavezna i na klijentu i na serveru.
- Tajne idu samo u `.env`. Novu promenljivu dodati i u `.env.example`.

## Način rada

- Menjati samo fajlove potrebne za trenutni korak.
- Za svaku funkcionalnost napisati testove i pokrenuti ih pre commita.
- Raditi na svojoj grani i spajati preko pull request-a.
