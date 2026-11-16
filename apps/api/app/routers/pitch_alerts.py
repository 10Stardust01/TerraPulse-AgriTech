"""Allowlisted Telegram sends with separate modes for forecasts and training scenarios."""
from __future__ import annotations

import hmac
import os
from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access import require_farm_access, workspace_digest
from app.core.db import SessionFactory, get_session
from app.models import CropIdentity, EnvironmentalSnapshot, Farm, Plot
from app.services.farmer_alerts.decision import evaluate_weather
from app.services.farmer_alerts.messages import render
from app.services.farmer_alerts.models import TelegramSubscription, PitchAlertSend
from app.services.farmer_alerts.pitch_message import rainfall_watch_message
from app.services.farmer_alerts.telegram import TelegramClient

router = APIRouter(prefix="/api/v1", tags=["pitch-alerts"])
COOLDOWN_SECONDS = 90
MAX_SENDS_PER_DAY = 4


class PitchSendRequest(BaseModel):
    # The operator uses this for safely retrying if the browser loses the response.
    requestId: UUID
    useForecast: bool = False


class AdminPitchSendRequest(BaseModel):
    farmId: UUID
    requestId: UUID


def _authorized_pitch_farm(farm_id: UUID) -> bool:
    if os.environ.get("TERRAPULSE_TELEGRAM_ENABLED") != "1":
        return False
    if os.environ.get("TERRAPULSE_PITCH_ALERTS_ENABLED") != "1":
        return False
    if str(farm_id) != os.environ.get("TERRAPULSE_PITCH_FARM_ID", ""):
        return False
    expires = os.environ.get("TERRAPULSE_PITCH_EXPIRES_AT", "")
    if not expires:
        return False
    try:
        expiration = datetime.fromisoformat(expires.replace("Z", "+00:00"))
    except ValueError:
        return False
    return expiration.tzinfo is not None and expiration > datetime.now(timezone.utc)


def _require_admin(request: Request) -> None:
    expected = os.environ.get("CRON_SECRET", "")
    provided = request.headers.getlist("authorization")
    if (not expected or len(provided) != 1 or not hmac.compare_digest(
        provided[0], "Bearer " + expected
    )):
        raise HTTPException(403, "Forbidden")


async def _available_sub(session: AsyncSession, farm_id: UUID):
    return await session.scalar(
        select(TelegramSubscription).where(
            TelegramSubscription.farm_id == farm_id,
            TelegramSubscription.active.is_(True),
        ).order_by(TelegramSubscription.created_at, TelegramSubscription.id).limit(1)
    )


@router.get("/farms/{farm_id}/pitch-alert")
async def pitch_alert_status(
    farm_id: UUID, request: Request, session: Annotated[AsyncSession, Depends(get_session)],
) -> dict:
    """Owner-only; invisible for farms not explicitly approved for a pitch."""
    await require_farm_access(session, farm_id, workspace_digest(request))
    if not _authorized_pitch_farm(farm_id):
        return {"available": False}
    sub = await _available_sub(session, farm_id)
    latest = await session.scalar(select(PitchAlertSend).where(
        PitchAlertSend.farm_id == farm_id,
    ).order_by(PitchAlertSend.created_at.desc()).limit(1))
    cooldown = max(0, int((latest.created_at + timedelta(seconds=COOLDOWN_SECONDS)
                           - datetime.now(timezone.utc)).total_seconds()) + 1) if latest else 0
    return {"available": True, "connected": sub is not None,
            "cooldownSeconds": cooldown, "scenario": "rainfall-watch"}


async def _forecast_message(session: AsyncSession, farm: Farm, now: datetime, locale: str) -> str:
    rows = await session.execute(
        select(EnvironmentalSnapshot, Plot, CropIdentity)
        .join(Plot, Plot.id == EnvironmentalSnapshot.plot_id)
        .outerjoin(CropIdentity, CropIdentity.id == Plot.crop_id)
        .where(EnvironmentalSnapshot.farm_id == farm.id, Plot.farm_id == farm.id)
        .order_by(EnvironmentalSnapshot.created_at.desc())
        .limit(16)
    )
    local_date = now.astimezone(ZoneInfo(farm.timezone)).date()
    checked_plots = set()
    for snapshot, plot, crop in rows:
        c1 = (snapshot.payload or {}).get("c1Input") or {}
        if (
            plot.id in checked_plots
            or c1.get("farmId") != str(farm.id)
            or "open-meteo:forecast" not in c1.get("dataSourceIds", [])
        ):
            continue
        if any(row.get("ensembleMemberId") for row in c1.get("dailyWeather", [])):
            continue
        forecast_source = next(
            (source for source in c1.get("provenance", [])
             if source.get("sourceId") == "open-meteo:forecast"),
            None,
        )
        if not forecast_source or c1.get("simulationPeriod", {}).get("endDate", "") < local_date.isoformat():
            continue
        # The forecast source is independent of soil readiness or crop model capability.
        forecast = {
            **c1,
            "availability": {"status": "available"},
            "retrievedAt": forecast_source.get("retrievedAt"),
            "dataSourceIds": ["open-meteo:forecast"],
            "provenance": [forecast_source],
        }
        checked_plots.add(plot.id)
        events = evaluate_weather(
            farm_id=farm.id, plot_id=plot.id, crop_name=crop.canonical_name if crop else "your crop",
            c1=forecast, on_date=local_date, now=now,
        )
        if events:
            event = events[0]
            return f"{render(event.payload(), locale)}\n{event.evidence}\nSource: Open-Meteo forecast."
    raise HTTPException(409, "No fresh stored forecast meets the rainfall-watch threshold. Prepare weather evidence for the next three days and try again.")


async def _send_pitch(
    farm_id: UUID, request_id: UUID, *, browser_digest: str | None = None,
    use_forecast: bool = False,
) -> dict:
    if not _authorized_pitch_farm(farm_id):
        raise HTTPException(404, "Pitch alert not enabled for this farm")
    now = datetime.now(timezone.utc)
    receipt_id = uuid4()
    scenario = "rainfall-forecast" if use_forecast else "rainfall-watch"
    async with SessionFactory() as session:
        async with session.begin():
            await require_farm_access(session, farm_id, browser_digest)
            # Serializes simultaneous sends for this farm before rate-checking.
            farm = await session.scalar(select(Farm).where(
                Farm.id == farm_id
            ).with_for_update())
            if farm is None:
                raise HTTPException(404, "Farm not found")
            existing = await session.scalar(select(PitchAlertSend).where(
                PitchAlertSend.farm_id == farm_id,
                PitchAlertSend.request_id == request_id,
            ))
            if existing is not None:
                if existing.scenario != scenario:
                    raise HTTPException(409, "Request ID already belongs to another alert type")
                return {"sent": existing.status == "sent", "status": existing.status,
                        "receiptId": str(existing.id), "replayed": True,
                        "telegramMessageId": existing.telegram_message_id}
            sub = await _available_sub(session, farm_id)
            if sub is None:
                raise HTTPException(409, "Connect Telegram for this farm first")
            latest = await session.scalar(select(PitchAlertSend.created_at).where(
                PitchAlertSend.farm_id == farm_id,
            ).order_by(PitchAlertSend.created_at.desc()).limit(1))
            if latest is not None and now - latest < timedelta(seconds=COOLDOWN_SECONDS):
                raise HTTPException(429, "Please allow a short interval between pitch alerts")
            count = await session.scalar(select(func.count(PitchAlertSend.id)).where(
                PitchAlertSend.farm_id == farm_id,
                PitchAlertSend.created_at >= now - timedelta(hours=24),
            ))
            if count is not None and count >= MAX_SENDS_PER_DAY:
                raise HTTPException(429, "Daily pitch-alert limit reached")
            # Use an actual, verified crop identity, not a made-up farm name.
            row = await session.execute(select(Plot, CropIdentity).join(
                CropIdentity, Plot.crop_id == CropIdentity.id, isouter=True
            ).where(Plot.farm_id == farm_id).order_by(Plot.id).limit(1))
            plot_pair = row.first()
            crop_name = (plot_pair[1].canonical_name if plot_pair and plot_pair[1]
                         else "your crop")
            if use_forecast and not (sub.categories or {}).get("weather", False):
                raise HTTPException(409, "Enable weather alerts in your connected Telegram chat first")
            message = (
                await _forecast_message(session, farm, now, sub.locale)
                if use_forecast else rainfall_watch_message(crop_name)
            )
            chat_id = sub.chat_id
            receipt = PitchAlertSend(
                id=receipt_id, farm_id=farm_id, subscription_id=sub.id,
                request_id=request_id, scenario=scenario,
                status="sending", created_at=now,
            )
            session.add(receipt)

    # Do not hold database locks while waiting on Telegram's network.
    try:
        result = await TelegramClient().send(chat_id, message)
        success = bool(result.success and result.message_id is not None)
        message_id = result.message_id if success else None
        error_code = None if success else (result.error_code or "SEND_NOT_CONFIRMED")[:80]
    except (OSError, ValueError, RuntimeError):
        success, message_id, error_code = False, None, "SEND_UNAVAILABLE"
    async with SessionFactory() as session:
        async with session.begin():
            stored = await session.get(PitchAlertSend, receipt_id)
            if stored is not None:
                stored.status = "sent" if success else "failed"
                stored.telegram_message_id = message_id
                stored.error_code = error_code
    if not success:
        raise HTTPException(502, "Telegram could not confirm message delivery")
    return {"sent": True, "status": "sent", "receiptId": str(receipt_id),
            "scenario": scenario, "telegramMessageId": message_id}


@router.post("/farms/{farm_id}/pitch-alert")
async def pitch_alert_send(
    farm_id: UUID, payload: PitchSendRequest, request: Request,
) -> dict:
    return await _send_pitch(
        farm_id, payload.requestId, browser_digest=workspace_digest(request),
        use_forecast=payload.useForecast,
    )


@router.post("/telegram/pitch-send")
async def operator_pitch_alert_send(request: Request, payload: AdminPitchSendRequest) -> dict:
    """Operator-only fallback for a farm linked from a separate test browser."""
    _require_admin(request)
    return await _send_pitch(payload.farmId, payload.requestId)
