"""Search that ignores the spelling differences people do not think about in Arabic."""
from sqlalchemy import func

_MARKS = "\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652\u0640"  # harakat and tatweel
_FROM = "أإآٱةىؤئ" + _MARKS
_TO = "ااااهيوي"
_TABLE = str.maketrans(_FROM[: len(_TO)], _TO, _MARKS)


def normalize(text: str) -> str:
    return " ".join(text.lower().translate(_TABLE).split())


def matches(column, text: str):
    """`column` contains `text`, whatever the form of alef, teh marbuta or yeh."""
    pattern = normalize(text).replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
    return func.translate(func.lower(column), _FROM, _TO).like(f"%{pattern}%", escape="\\")
