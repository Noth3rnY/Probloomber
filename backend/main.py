from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from db import uploads
from routes import accounts, courses, dashboard, practice, questions

app = FastAPI(title="Probloomber")
app.mount("/api/uploads", StaticFiles(directory=uploads), name="uploads")
for module in (accounts, courses, dashboard, questions, practice):
    app.include_router(module.router)

if __name__ == "__main__":
    import json

    with open("openapi.json", "w", encoding="utf8") as output:
        json.dump(app.openapi(), output)
