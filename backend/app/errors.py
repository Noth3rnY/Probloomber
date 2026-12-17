class RequestError(Exception):
    def __init__(self, status: int, detail: str):
        self.status = status
        self.detail = detail
        super().__init__(f"{status}: {detail}")


def require(ok, msg="无权操作", status=403):
    if not ok:
        raise RequestError(status, msg)
