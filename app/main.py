import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.core.config import settings
from app.api import (
    auth,
    users,
    medicines,
    customers,
    sales,
    suppliers,
    purchases,
    inventory,
    notifications,
    forecasts,
    credit,
    financial,
    reports,
    audit,
    system,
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


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(medicines.router)
app.include_router(customers.router)
app.include_router(sales.router)
app.include_router(suppliers.router)
app.include_router(purchases.router)
app.include_router(inventory.router)
app.include_router(notifications.router)
app.include_router(forecasts.router)
app.include_router(credit.router)
app.include_router(financial.router)
app.include_router(reports.router)
app.include_router(audit.router)
app.include_router(system.router)



@app.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}
