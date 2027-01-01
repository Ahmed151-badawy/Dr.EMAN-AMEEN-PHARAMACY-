from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "Dr. Eman Ameen Pharmacy"
    ENV: str = "development"

    DATABASE_URL: str = (
        "postgresql+psycopg2://pharmacy:pharmacy_local_pw@db:5432/pharmacy_db"
    )

    SECRET_KEY: str = "dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    CORS_ORIGINS: str = ""
    # True when requests arrive through the bundled nginx, which sets X-Real-IP
    BEHIND_PROXY: bool = True

    # Largest discount each role may give alone; administrators have no limit
    MAX_DISCOUNT_PERCENT_CASHIER: float = 5
    MAX_DISCOUNT_PERCENT_PHARMACIST: float = 20

    # Refuse sales from anyone who has not opened a cash shift
    REQUIRE_OPEN_SHIFT: bool = False

    BACKUP_STATUS_FILE: str = "/backups/last_backup.json"
    BACKUP_MAX_AGE_HOURS: int = 36

    # Low stock / expiry thresholds used by the rule-based alert system (Phase 5/6)
    EXPIRY_WARNING_DAYS: int = 60
    EXPIRY_CRITICAL_DAYS: int = 14

    # Forecasting defaults (Phase 7)
    FORECAST_LOOKBACK_DAYS: int = 30
    FORECAST_LEAD_TIME_DAYS: int = 7
    FORECAST_HORIZON_DAYS: int = 30
    STOCKOUT_ALERT_DAYS: int = 7


    @model_validator(mode="after")
    def refuse_unsafe_production(self) -> "Settings":
        if self.ENV == "production" and (len(self.SECRET_KEY) < 32 or "change" in self.SECRET_KEY.lower()):
            raise ValueError("SECRET_KEY in .env must be a random value of at least 32 characters")
        return self


settings = Settings()
