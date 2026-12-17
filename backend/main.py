from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import accounts, courses, dashboard, practice, questions
from app.errors import RequestError
from app.storage.images import uploads

app = FastAPI(title="Probloomber")
app.mount("/api/uploads", StaticFiles(directory=uploads), name="uploads")
for module in (accounts, courses, dashboard, questions, practice):
    app.include_router(module.router)


@app.exception_handler(RequestError)
async def request_error(request, exc: RequestError):
    return JSONResponse(status_code=exc.status, content={"detail": exc.detail})


if __name__ == "__main__":
    import json

    with open("openapi.json", "w", encoding="utf8") as output:
        json.dump(app.openapi(), output)
