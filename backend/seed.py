import getpass
import sys

from app.accounts import reset_password
from app.storage.database import DB
from app.storage.models import User
from demo.generate import seed

if __name__ == "__main__":
    with DB.begin() as db:
        if len(sys.argv) > 1:
            account = db.query(User).filter_by(login=sys.argv[1]).one()
            password = getpass.getpass("新密码：")
            if len(password) < 6:
                raise SystemExit("密码至少六位")
            reset_password(db, account, password)
        else:
            seed(db)
