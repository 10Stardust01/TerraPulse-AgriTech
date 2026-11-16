import { useEffect, useRef, useState } from "react";
import { apiClient } from "../services/apiClient";

type PitchStatus = { available: boolean; connected?: boolean; cooldownSeconds?: number };

/** Only appears for the explicitly allowed farm; the server authorizes every send. */
export function PitchAlertControl({ farmId, plotId, timezone }: { farmId: string; plotId?: string; timezone: string }) {
  const [status, setStatus] = useState<PitchStatus>();
  const [busy, setBusy] = useState<"prepare" | "send">();
  const [result, setResult] = useState("");
  const requestId = useRef<string>(undefined);

  useEffect(() => {
    let active = true;
    apiClient.getPitchAlertStatus(farmId)
      .then((value) => { if (active) setStatus(value); })
      .catch(() => { if (active) setStatus({ available: false }); });
    return () => { active = false; };
  }, [farmId]);

  if (!status?.available) return null;

  const send = async () => {
    if (busy) return;
    setBusy("send");
    setResult("");
    try {
      requestId.current ??= crypto.randomUUID();
      const receipt = await apiClient.sendPitchAlert(farmId, requestId.current);
      requestId.current = undefined;
      if (!receipt.sent || receipt.telegramMessageId == null) throw new Error("Telegram acceptance was not confirmed.");
      setResult("Telegram accepted the rainfall watch.");
      setStatus({ ...status, cooldownSeconds: 90 });
    } catch (err) {
      if (!(err instanceof TypeError)) requestId.current = undefined;
      setResult(err instanceof Error ? err.message : "The alert could not be delivered.");
    } finally {
      setBusy(undefined);
    }
  };

  const prepare = async () => {
    if (!plotId || busy) return;
    setBusy("prepare");
    setResult("");
    try {
      const startDate = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone }).format(new Date());
      const endDate = new Date(Date.parse(startDate) + 2 * 86400000).toISOString().slice(0, 10);
      const evidence = await apiClient.prepareEnvironment({
        farmId, plotId, simulationPeriod: { startDate, endDate }, includeEnsemble: false,
        requestedOutputs: [], requireQuantitativeSimulation: false,
      });
      const days = evidence.c1Input?.dailyWeather?.filter((day) =>
        day.rainfallMm.availability.status === "available") ?? [];
      setResult(days.length === 0 ? "Open-Meteo rainfall data was unavailable."
        : days.some((day) => (day.rainfallMm.value ?? 0) >= 20)
          ? "The forecast meets the watch threshold. You can send it to Telegram."
          : "The stored forecast is below the watch threshold.");
    } catch (err) {
      setResult(err instanceof Error ? err.message : "Forecast could not be prepared.");
    } finally {
      setBusy(undefined);
    }
  };

  return <section className="form-panel" aria-label="Rainfall watch">
    <p className="eyebrow">Rainfall watch</p>
    <h3>Send a rainfall watch to Telegram</h3>
    <p>Send a watch when a fresh stored Open-Meteo forecast projects at least 20 mm of rain on a day within the next three days.</p>
    <div className="form-actions">
    <button className="secondary-button" type="button" disabled={!plotId || Boolean(busy)} onClick={prepare}>
      {busy === "prepare" ? "Preparing forecast…" : "Prepare rainfall forecast"}
    </button>
    <button className="primary-button" type="button"
      disabled={Boolean(busy) || !status.connected || (status.cooldownSeconds ?? 0) > 0}
      onClick={send}>
      {busy === "send" ? "Sending…" : "Send rainfall watch ↗"}
    </button>
    </div>
    {!status.connected && <p>Connect Telegram for this farm first.</p>}
    {(status.cooldownSeconds ?? 0) > 0 && <p>Alert sent recently. Reopen this farm after the cooldown to send again.</p>}
    {result && <p role="status">{result}</p>}
  </section>;
}
