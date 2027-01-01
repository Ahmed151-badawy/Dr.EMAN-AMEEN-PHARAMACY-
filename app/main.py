import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

from app.core.config import settings
from app.modules.alerts.api import router as alerts
from app.modules.audit.api import router as audit
from app.modules.catalogue.api import router as catalogue
from app.modules.credit.api import router as credit
from app.modules.customers.api import router as customers
from app.modules.finance.api import router as finance
from app.modules.forecasting.api import router as forecasting
from app.modules.insurance.api import router as insurance
from app.modules.purchasing.api import router as purchasing
from app.modules.reports.api import router as reports
from app.modules.sales.api import router as sales
from app.modules.shifts.api import router as shifts
from app.modules.stock.api import router as stock
from app.modules.stock.count_api import router as stock_counts
from app.modules.suppliers.api import router as suppliers
from app.modules.system.api import router as system
from app.modules.users.api import router as users
from app.modules.users.auth_api import router as auth

ROUTERS = (
    auth, users, catalogue, customers, sales, suppliers, purchasing, stock, alerts, forecasting, credit,
    finance, reports, audit, system, shifts, stock_counts, insurance,
)

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("pharmacy")



@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Pharmacy system started, env=%s", settings.ENV)
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)


@app.exception_handler(OperationalError)
async def busy_or_down(_request: Request, error: OperationalError):
    """Two requests blocked each other, or the database is not reachable. Nothing was saved."""
    logger.error("Database problem: %s", error.orig)
    return JSONResponse(status_code=503, content={"detail": "The system is busy. Nothing was saved; try again."})


@app.exception_handler(IntegrityError)
async def conflicting_data(_request: Request, error: IntegrityError):
    logger.warning("Refused by a database rule: %s", error.orig)
    return JSONResponse(
        status_code=409, content={"detail": "This conflicts with existing data. Refresh the page and try again."}
    )


origins = [origin.strip() for origin in settings.CORS_ORIGINS.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,  # logins use a header, not cookies
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request logging middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    logger.info(
        "%s %s -> %s (%.0fms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


for router in ROUTERS:
    app.include_router(router)


@app.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
