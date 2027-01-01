"""One place that decides when work is saved: everything in the block, or none of it."""
from contextlib import contextmanager

from sqlalchemy.orm import Session


@contextmanager
def atomic(db: Session):
    try:
        yield
        db.commit()
    except Exception:
        db.rollback()
        raise
