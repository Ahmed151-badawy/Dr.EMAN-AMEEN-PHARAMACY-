from decimal import Decimal, ROUND_HALF_UP

CENT = Decimal("0.01")
COST = Decimal("0.000001")
ZERO = Decimal("0.00")


def dec(value) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(str(value or 0))


def money(value) -> Decimal:
    return dec(value).quantize(CENT, rounding=ROUND_HALF_UP)


def unit_cost(value) -> Decimal:
    return dec(value).quantize(COST, rounding=ROUND_HALF_UP)
