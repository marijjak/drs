# Platforma za razmenu ribolovnih lokacija i ulova

Distribuirani računarski sistemi 2026/2027.


## Komponente

- `engine/`: Flask (Python 3.9) REST API
- `client/`: React + Vite (uskoro)
- MySQL i Redis (uskoro, preko Docker-a)

## Pokretanje engine-a (lokalno)

Potrebno: Python 3.9 (npr. preko pyenv-win) i pipenv.

Najnoviji pipenv i virtualenv više ne rade sa Pythonom 3.9:

```
python -m pip install --user "pipenv==2025.0.4" "virtualenv<21"
```

Zatim iz foldera `engine` (putanju zameni svojom putanjom do Pythona 3.9):

```
cd engine
python -m pipenv --python "$HOME\.pyenv\pyenv-win\versions\3.9.13\python.exe" install --dev
python -m pipenv run python app.py
```

Provera: otvori `http://localhost:5000/api/health`, treba da vrati `{"status": "ok"}`.

## Testovi

```
cd engine
python -m pipenv run python -m pytest
```
