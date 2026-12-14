FROM python:3.14-slim
WORKDIR /srv/backend
RUN pip install --no-cache-dir uv==0.13.15
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
ENV PATH="/srv/backend/.venv/bin:$PATH"
COPY . .
CMD ["sh","-c","alembic upgrade head && exec uvicorn main:app --host 0.0.0.0"]
