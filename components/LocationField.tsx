"use client";
import { useState } from "react";
import { pointLink, readLocation } from "@/lib/location";

/** Fills in a Google Maps link from the phone's position, or takes a pasted one. */
export default function LocationField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), link = readLocation(value);
  const locate = () => {
    if (busy) return;
    const fail = "We couldn't get your location. Paste a Google Maps link instead.";
    if (!navigator.geolocation) return setMsg(fail);
    setBusy(true); setMsg("");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => { setBusy(false); onChange(pointLink(c.latitude, c.longitude)); setMsg(c.accuracy > 150 ? "This may be a little off. Check it on the map, or paste a link instead." : "Location added."); },
      (e) => { setBusy(false); setMsg(e.code === 1 ? "Location is blocked for this site. Allow it in your browser, or paste a Google Maps link." : fail); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  return (
    <div className="locate" role="group" aria-labelledby="l-loc">
      <p id="l-loc" className="flabel">Delivery location</p>
      <p className="hint">Ama uses this to work out the distance and find you.</p>
      <button type="button" className="btn gold" onClick={locate}><span>{busy ? "Finding you" : "Use my current location"}</span></button>
      <label htmlFor="f-location">Or paste a Google Maps link</label>
      <input id="f-location" value={value} onChange={(e) => { setMsg(""); onChange(e.target.value); }} placeholder="https://maps.app.goo.gl/..." autoComplete="off" maxLength={1500} aria-describedby="e-location m-location" aria-invalid={error ? true : undefined} />
      <p className="hint" id="m-location" aria-live="polite">{msg}{link && <> <a href={link} target="_blank" rel="noreferrer">Check it on the map</a></>}</p>
      <p className="err" id="e-location" aria-live="polite">{error}</p>
    </div>
  );
}
