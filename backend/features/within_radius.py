"""Search open pharmacies in a bounded area without retaining the origin."""

import logging
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field
import psycopg

from backend.config import QUERIES_DIR
from backend.db import connect_readonly
from backend.features.nearest import NearestPharmacy

MIN_RADIUS_M = 100
MAX_RADIUS_M = 200_000
MAX_RESULTS = 100
QUERY = (QUERIES_DIR / "within_radius.sql").read_text(encoding="utf-8")
NO_STORE = {"Cache-Control": "no-store"}
INVALID_REQUEST = {"detail": "Paramètres de recherche invalides."}
logger = logging.getLogger(__name__)


class PrivateRadiusRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def validate(request: Request):
            if not request.query_params:
                try:
                    return await handler(request)
                except RequestValidationError:
                    pass
            return JSONResponse(status_code=422, content=INVALID_REQUEST, headers=NO_STORE)

        return validate


router = APIRouter(prefix="/api/pharmacies", tags=["pharmacies"], route_class=PrivateRadiusRoute)


class RadiusInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lat: Annotated[float, Field(strict=True, ge=-90, le=90, allow_inf_nan=False)]
    lon: Annotated[float, Field(strict=True, ge=-180, le=180, allow_inf_nan=False)]
    radius_m: Annotated[float, Field(strict=True, ge=MIN_RADIUS_M, le=MAX_RADIUS_M, allow_inf_nan=False)]
    filter: Literal["open", "24h"] = "open"
    limit: Annotated[int, Field(strict=True, ge=1, le=MAX_RESULTS)] = MAX_RESULTS


class RadiusResult(BaseModel):
    pharmacies: list[NearestPharmacy]
    total: int
    truncated: bool


@router.post("/within-radius", response_model=RadiusResult)
def within_radius(body: RadiusInput, response: Response):
    response.headers.update(NO_STORE)
    try:
        with connect_readonly() as conn:
            rows = conn.execute(QUERY, body.model_dump()).fetchall()
    except psycopg.Error:
        logger.warning("Radius query unavailable")
        raise HTTPException(status_code=503, detail="Service de recherche indisponible.", headers=NO_STORE) from None

    total = rows[0]["total"] if rows else 0
    return {"pharmacies": rows, "total": total, "truncated": total > len(rows)}
