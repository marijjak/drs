FROM python:3.9-slim

WORKDIR /usr/src/app

RUN pip install --no-cache-dir "pipenv==2025.0.4" "virtualenv<21"

COPY Pipfile Pipfile.lock ./
RUN pipenv install --system --deploy

COPY . .

EXPOSE 5000
CMD ["sh", "-c", "flask --app app init-db && exec gunicorn --bind 0.0.0.0:5000 --workers 1 --threads 50 'app:create_app()'"]
