"""Slice C, étape a : recherche géographique depuis la seule vue v_open_now."""

from datetime import datetime, timezone
import logging
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import AwareDatetime, BaseModel, BeforeValidator, field_serializer
import psycopg

from backend.config import QUERIES_DIR
from backend.db import connect_readonly

class NearestValidationRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def sanitized_handler(request: Request):
            try:
                return await handler(request)
            except RequestValidationError:
                return JSONResponse(status_code=422, content={"detail": "Paramètres de recherche invalides."})

        return sanitized_handler


def integer_query_value(value):
    # Pydantic's regular integer coercion also accepts strings such as "3.0".
    if isinstance(value, str) and (not value.isascii() or not value.isdecimal()):
        raise ValueError("Expected a whole number")
    return value


router = APIRouter(prefix="/api/pharmacies", tags=["pharmacies"], route_class=NearestValidationRoute)
logger = logging.getLogger(__name__)

_QUERY = (QUERIES_DIR / "nearest.sql").read_text(encoding="utf-8")
_FILTERS = {"open": "", "24h": "WHERE has_active_24h_duty"}


class NearestPharmacy(BaseModel):
    id: int
    name: str
    address: str
    phone: str | None
    latitude: float
    longitude: float
    distance_m: float
    has_active_24h_duty: bool
    last_status: Literal["open", "closed"] | None
    last_confirmed_at: AwareDatetime | None

    @field_serializer("last_confirmed_at")
    def utc_timestamp(self, value: datetime | None) -> str | None:
        if value is None:
            return None
        return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


@router.get("/nearest", response_model=list[NearestPharmacy])
def nearest(
    lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
    lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
    filter_name: Annotated[Literal["open", "24h"], Query(alias="filter")] = "open",
    limit: Annotated[int, Query(ge=1, le=10), BeforeValidator(integer_query_value)] = 3,
):
    # Only trusted SQL fragments are formatted. Coordinates and limit are bound.
    # Both returned distance and ordering use precisely the geography <-> operator.
    query = _QUERY.format(
        where=_FILTERS[filter_name],
        distance_expression="geom <-> here.pt",
        extra_columns=(
            ", phone, ST_Y(geom::geometry) AS latitude,"
            " ST_X(geom::geometry) AS longitude"
        ),
    )
    try:
        with connect_readonly() as conn:
            return conn.execute(query, {"lat": lat, "lon": lon, "limit": limit}).fetchall()
    except psycopg.Error as exc:
        # Never log the DSN, SQL, password, host or exception message.
        logger.warning("Nearest query unavailable (%s)", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Service de recherche indisponible.") from None
