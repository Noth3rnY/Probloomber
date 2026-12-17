import secrets
from io import BytesIO

from PIL import Image

from app.errors import RequestError
from app.storage.database import root

uploads = root / "uploads"
uploads.mkdir(parents=True, exist_ok=True)


def image(data, save=True):
    try:
        if len(data) > 5000000:
            raise ValueError
        im = Image.open(BytesIO(data))
        ext = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}[im.format]
        if im.width * im.height > 20000000:
            raise ValueError
        im.verify()
    except Exception as exc:
        raise RequestError(400, "仅支持不超过 5 MB 的 JPG、PNG、WebP 图片") from exc
    name = secrets.token_hex(16) + "." + ext
    if save:
        (uploads / name).write_bytes(data)
    return "/api/uploads/" + name
