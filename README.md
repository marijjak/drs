# Platforma za razmenu ribolovnih lokacija i ulova

Distribuirani računarski sistemi 2026/2027.

## Komponente

- `client/`: React + Vite, u Docker-u ga služi nginx
- `engine/`: Flask (Python 3.9) REST API i WebSocket
- MySQL: trajni podaci, preko SQLAlchemy ORM-a
- Redis: blokada prijave, crna lista tokena i keš prognoze, lokacija i autora

## Pokretanje

Potreban je Docker Desktop.

1. Kopiraj `.env.example` u `.env` i popuni `SECRET_KEY`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `ADMIN_LOZINKA` i `TEST_LOZINKA`. `SECRET_KEY` može da se napravi ovako:

   ```
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

2. Pokreni sve četiri komponente:

   ```
   docker compose up --build
   ```

3. Dodaj test korisnike i 6 lokacija sa pravim koordinatama (može da se ponovi, ne pravi duplikate):

   ```
   docker compose exec engine flask --app app seed
   ```

Klijent je na `http://localhost:5173`, a engine na `http://localhost:5000`.

### Nalozi za testiranje

| Uloga | Email | Lozinka |
|---|---|---|
| admin | `ADMIN_EMAIL` iz `.env` | `ADMIN_LOZINKA` iz `.env` |
| autor | `autor1@primer.rs`, `autor2@primer.rs` | `TEST_LOZINKA` iz `.env` |
| ribolovac | `ribolovac1@primer.rs` do `ribolovac3@primer.rs` | `TEST_LOZINKA` iz `.env` |

### Slanje mejlova

Dok je `SMTP_HOST` prazan, mejlovi se samo ispisuju u log engine-a. Za pravo slanje upiši u `.env` podatke iz svog SMTP naloga (npr. Mailtrap): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` i `SMTP_PASSWORD`. Zatim pokreni `docker compose up -d` i proveri:

```
docker compose exec engine flask --app app probni-mejl neko@primer.rs
```

### Kad se promeni model

Nove tabele se prave same pri pokretanju, ali se postojeće ne menjaju. Kad se promene kolone u postojećem modelu, obriši bazu i pokreni ponovo. Ova komanda briše sve podatke i slike:

```
docker compose down -v
```

### Pristup sa drugog računara

1. U `.env` dodaj adresu računara na kom radi aplikacija, npr. `CLIENT_ORIGINS=http://localhost:5173,http://192.168.1.5:5173`.
2. Pokreni `docker compose up -d`.
3. Na drugom računaru u istoj mreži otvori `http://192.168.1.5:5173`.

Adresu računara prikazuje `ipconfig` (IPv4 Address). Ona može da se promeni u drugoj mreži, pa je pre odbrane treba proveriti. Ako stranica ne može da se otvori, proveri da li Windows Firewall dozvoljava Docker Desktop.

## Razvoj bez pravljenja kontejnera

Baza i Redis ostaju u Docker-u:

```
docker compose up -d mysql redis
```

### Engine

Najnoviji pipenv i virtualenv više ne rade sa Pythonom 3.9:

```
python -m pip install --user "pipenv==2025.0.4" "virtualenv<21"
```

Kopiraj `.env` u folder `engine`, pa iz njega pokreni (putanju zameni svojom putanjom do Pythona 3.9):

```
python -m pipenv --python "$HOME\.pyenv\pyenv-win\versions\3.9.13\python.exe" install --dev
python -m pipenv run flask --app app init-db
python -m pipenv run python app.py
```

### Client

```
cd client
npm install
npm run dev
```

## Testovi

```
cd engine
python -m pipenv run python -m pytest
```

```
cd client
npm test
```

Testovi engine-a podrazumevano koriste privremenu bazu u memoriji. Za proveru na MySQL-u postavi `TEST_DATABASE_URL` na praznu bazu, jer testovi na kraju brišu sve tabele.

## API za prijavu

| Ruta | Opis |
|---|---|
| `POST /api/auth/register` | registracija, uloga je uvek `ribolovac` |
| `POST /api/auth/login` | vraća JWT i podatke o korisniku |
| `POST /api/auth/logout` | poništava token |

Token se šalje u zaglavlju `Authorization: Bearer <token>`.

## Pregled lokacija

| Ruta | Opis |
|---|---|
| `GET /api/locations` | sve lokacije, dostupno i bez prijave |
| `GET /api/locations/<id>` | jedna lokacija |

Pretraga i filteri rade u klijentu (`utils/pretraga.js`). Reke na karti su u `podaci/vode.json` i potiču iz OpenStreetMap-a.

## Ocene i omiljene

| Ruta | Opis |
|---|---|
| `POST /api/locations/<id>/rating` | ocena od 1 do 5, npr. `{"ocena": 4}`; nova ocena menja staru, autor ne ocenjuje svoju lokaciju |
| `POST /api/locations/<id>/favorite` | dodaje lokaciju u omiljene |
| `DELETE /api/locations/<id>/favorite` | uklanja lokaciju iz omiljenih |
| `GET /api/users/me/favorites` | omiljene lokacije prijavljenog korisnika |

Sve rute traže prijavu. `GET /api/locations` i `GET /api/locations/<id>` vraćaju i `prosecna_ocena` i `broj_ocena`, a jedna lokacija i `broj_omiljenih`, `moja_ocena`, `omiljena` i `prati`.

## Praćenje lokacija i obaveštenja

| Ruta | Opis |
|---|---|
| `POST /api/locations/<id>/follow` | korisnik počinje da prati lokaciju |
| `DELETE /api/locations/<id>/follow` | prestaje da je prati |
| `/ws/notifications?token=<JWT>` | WebSocket za obaveštenja uživo |

Sve traže prijavu. Kad neko zabeleži ulov, poruku dobijaju svi koji prate tu lokaciju i imaju otvoren sajt, osim onoga ko je ulov zabeležio:

```json
{"tip": "nov_ulov", "ulov_id": 7, "location_id": 1, "lokacija": "Tisa kod Titela", "korisnik": "Ana Savić", "vrsta": "som", "tezina_kg": 12.5}
```

Obaveštenja se ne čuvaju, pa ih ne vidi ko tada nije na sajtu. Otvorene veze su u memoriji engine-a, zato gunicorn mora da ima jedan worker.

## Dnevnik ulova

| Ruta | Opis |
|---|---|
| `POST /api/locations/<id>/catches` | beleži ulov, npr. `{"vrsta": "som", "tezina_kg": 12.5, "duzina_cm": 110, "datum": "2026-06-14"}`; mogu ribolovac i autor |
| `PUT /api/catches/<id>` | menja svoj ulov, šalju se sva polja |
| `DELETE /api/catches/<id>` | briše svoj ulov |
| `GET /api/users/me/catches` | ulovi prijavljenog korisnika, najnoviji prvi |

Slika je opciona. Kad se šalje, zahtev je `multipart/form-data` sa poljima `podaci` (JSON kao gore) i `slika`. Vrsta ribe se čuva malim slovima. `GET /api/locations/<id>` vraća i `ulovi` i `rekordni_ulov` (najteža riba, ili `null`).

## Prognoza za ribolov

`GET /api/locations/<id>/forecast` vraća prognozu za 5 dana sa ocenom svakog dana. Dostupna je i bez prijave.

| Odgovor | Kada |
|---|---|
| `200` | prognoza je spremna; kad je `zastarelo` `true`, podaci su iz rezerve i u `napomena` piše da možda nisu aktuelni |
| `202` | proces priprema prognozu, klijent pita ponovo za 2 sekunde |
| `503` | Open-Meteo ne radi, a nema ni rezerve |

Svaki dan ima `datum`, `temp_min`, `temp_max`, `vetar_kmh`, `vetar_pravac` (stepeni), `pritisak_hpa`, `promena_pritiska`, `padavine_mm`, `kod_vremena`, `ocena`, `kategorija` i `preporuka`.

### Formula

Ocena je zbir poena za pet parametara, od 0 do 100:

| Parametar | Najviše poena | Svi poeni | Nula poena |
|---|---|---|---|
| promena pritiska od prethodnog dana | 25 | do 2 hPa | od 10 hPa |
| najjači vetar u danu | 25 | do 15 km/h | od 40 km/h |
| srednja temperatura, `(min + max) / 2` | 25 | 12 do 24 °C | do 0 °C ili od 35 °C |
| pritisak | 15 | 1010 do 1020 hPa | do 995 hPa ili od 1035 hPa |
| padavine | 10 | do 1 mm | od 15 mm |

Između granica poeni ravnomerno opadaju. Na primer, vetar od 27,5 km/h je tačno na pola između 15 i 40, pa nosi 12,5 od 25 poena. Smer promene pritiska nije važan, gleda se samo koliko se promenio.

Kategorije: 0–39 `nepovoljni`, 40–69 `umereni`, 70–100 `povoljni`. Kad je vetar 40 km/h ili jači, ili se očekuje grmljavina (`kod_vremena` od 95), ocena je najviše 39, jer tada nije bezbedno na vodi.

Zašto ove težine:

- Promena pritiska, vetar i temperatura nose najviše, jer najviše utiču na aktivnost ribe i na samo pecanje.
- Promena pritiska nosi više od samog pritiska, jer ribi više smeta nagla promena nego stalno visok ili nizak pritisak.
- Padavine nose najmanje, jer slaba kiša ne sprečava pecanje.
- Pravac vetra se prikazuje, ali ne ulazi u ocenu, jer njegov uticaj zavisi od položaja obale.

Granice i težine su naša procena, a ne rezultat naučnog istraživanja. Sve su na jednom mestu, u `FORMULA` u `services/scoring.py`.

### Kad Open-Meteo ne radi

Poziv čeka odgovor najviše 5 sekundi. Posle 3 greške zaredom prekidač (circuit breaker) pauzira sve pozive na 60 sekundi. Posle pauze se pokušava ponovo: uspeh briše brojač grešaka, a nova greška odmah vraća pauzu.

## Administracija

| Ruta | Opis |
|---|---|
| `GET /api/admin/stats` | broj autora, ribolovaca, njihov zbir i broj lokacija |
| `POST /api/admin/reports` | pokreće pravljenje PDF izveštaja, vraća `202` i `report_id` |
| `GET /api/admin/reports/<id>` | status izveštaja: `u_obradi`, `gotov` ili `greska` |
| `GET /api/admin/reports/<id>/pdf` | preuzimanje gotovog izveštaja |

Kad admin odobri ili odbije zahtev za ulogu autora, korisnik dobija mejl.

## Redis ključevi

| Ključ | Značenje | TTL |
|---|---|---|
| `login_fail:{email}` | broj neuspešnih prijava | 15 min od poslednjeg pokušaja |
| `login_block:{email}` | blokada posle 3 neuspešna pokušaja | 15 min |
| `blacklist:{jti}` | odjavljen token | do isteka tokena |
| `report:{id}` | status PDF izveštaja | 5 min u obradi, zatim 1 h |
| `popular_locations` | do pet najpopularnijih lokacija | 10 min |
| `top_authors` | do pet najbolje ocenjenih autora | 10 min |
| `weather:{id}` | sveža prognoza za lokaciju | 30 min |
| `weather_last:{id}` | rezerva kad Open-Meteo ne radi | 24 h |
| `weather_obrada:{id}` | proces već priprema prognozu | 30 s, briše se na kraju obrade |
| `weather_greska:{id}` | poslednji pokušaj nije uspeo | 10 s |
| `cb:weather:fails` | broj grešaka zaredom | 10 min od poslednje greške |
| `cb:weather:open` | pozivi su pauzirani | 60 s |

`GET /api/locations/popular` vraća lokacije koje imaju ocenu ili su nekome omiljene.
Redom se porede prosečna ocena, broj dodavanja u omiljene i broj ocena.
Lokacije bez ocene dolaze poslednje. `GET /api/authors/top` koristi isti prosek svih
ocena autorovih lokacija kao PDF izveštaj.

Prvi poziv čita iz baze i čuva rezultat u Redis-u. Sledeći pozivi ne produžavaju TTL.
Posle izmene lokacija, ocena ili omiljenih, promene imena, brisanja naloga ili dodavanja
test podataka, `invalidate_location_caches()` briše obe liste. Ako Redis nije dostupan,
ove dve javne rute čitaju iz baze. Ako brisanje ne uspe, prethodni rezultat može ostati do isteka TTL-a.


Prognoza se osvežava kad istekne TTL. Uz nju se čuvaju i koordinate, pa stara prognoza ne važi kad autor promeni koordinate lokacije.

## Procesi

`services/email.py`: `send_email(to, subject, body)` šalje mejl u zasebnom procesu, pa HTTP zahtev ne čeka. Kad je `SMTP_HOST` prazan, mejl se samo ispisuje u log engine-a.

`services/izvestaj.py`: `pokreni_izvestaj(podaci)` pravi PDF u zasebnom procesu i odmah vraća id izveštaja. Kad proces završi, sam upisuje status u Redis, a klijent ga proverava na 2 sekunde.

`services/obrada_prognoze.py`: `pokreni_ocenjivanje(lokacija_id, koordinate)` u zasebnom procesu (`Process`) preuzima prognozu, a zatim `Pool.map` ocenjuje svaki dan u posebnom procesu. Rezultat se upisuje u Redis. Za istu lokaciju istovremeno radi samo jedan takav proces.
