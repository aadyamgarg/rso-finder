import { geoJSON, type PathOptions } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Loader2, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import { findRso, RSOS, type Rso } from "../data/rsos";
import {
  CAMPUS_CENTER,
  findBuilding,
  loadBuildings,
  type Building,
  type CampusBuildings,
} from "../lib/campusMap";
import type { ShortlistEntry } from "../lib/shortlist";

const BUILDING_STYLE: PathOptions = { color: "#13294b", weight: 1, fillColor: "#2f6fd6", fillOpacity: 0.65 };
const HIGHLIGHT_STYLE: PathOptions = { color: "#b8360f", weight: 2, fillColor: "#e84a27", fillOpacity: 0.85 };
const START_ZOOM = 16;
const HIGHLIGHT_MAX_ZOOM = 18;

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; buildings: CampusBuildings };

/** Pans and zooms the map to the highlighted building whenever it changes. */
function ZoomToBuilding({ building }: { building: Building | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (building) {
      map.flyToBounds(geoJSON(building).getBounds(), { maxZoom: HIGHLIGHT_MAX_ZOOM, padding: [40, 40] });
    }
  }, [map, building]);
  return null;
}

interface CampusMapProps {
  selectedRsoId: string | null;
  onSelect: (rsoId: string) => void;
  shortlist: ShortlistEntry[];
}

export function CampusMap({ selectedRsoId, onSelect, shortlist }: CampusMapProps) {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadBuildings()
      .then((buildings) => !cancelled && setLoad({ status: "ready", buildings }))
      .catch((error: Error) => !cancelled && setLoad({ status: "error", message: error.message }));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const shortlistedIds = new Set(shortlist.map((entry) => entry.rsoId));
  // Only clubs that list where they meet can be found on the map.
  const shortlisted = shortlist
    .map((entry) => findRso(entry.rsoId))
    .filter((rso): rso is Rso => !!rso?.location);
  const others = RSOS.filter((rso) => !shortlistedIds.has(rso.id));
  const selected = selectedRsoId ? findRso(selectedRsoId) : undefined;
  const highlighted =
    load.status === "ready" && selected ? findBuilding(load.buildings, selected.building) : undefined;

  function retry() {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  const clubButton = (rso: Rso) => (
    <li key={rso.id}>
      <button
        type="button"
        className={`map-club ${rso.id === selectedRsoId ? "map-club-active" : ""}`}
        aria-pressed={rso.id === selectedRsoId}
        onClick={() => onSelect(rso.id)}
      >
        <span className="map-club-name">{rso.name}</span>
        <span className="map-club-place">{rso.location}</span>
      </button>
    </li>
  );

  return (
    <section className="results map-page">
      <div className="section-head">
        <h2>Campus map</h2>
        <p className="field-sub">Pick a club to see where it meets.</p>
      </div>

      <div className="map-layout">
        <nav className="map-clubs" aria-label="Clubs">
          {shortlisted.length > 0 && (
            <>
              <h3>Your shortlist</h3>
              <ul>{shortlisted.map(clubButton)}</ul>
            </>
          )}
          <h3>{shortlisted.length > 0 ? "Other clubs" : "All clubs"}</h3>
          <ul>{others.map(clubButton)}</ul>
        </nav>

        <div className="map-main">
          <div className="map-info" aria-live="polite">
            {!selected ? (
              <p>
                <MapPin size={16} /> Choose a club from the list to highlight its building in orange.
              </p>
            ) : !selected.location ? (
              <p>
                <MapPin size={16} /> <strong>{selected.name}</strong> doesn't list where it meets.
              </p>
            ) : load.status === "ready" && !highlighted ? (
              <p>
                <MapPin size={16} /> <strong>{selected.name}</strong> meets at {selected.location}, which
                isn't a building on this map.
              </p>
            ) : (
              <p>
                <MapPin size={16} /> <strong>{selected.name}</strong> meets at {selected.location}
                {selected.meetingDay && selected.meetingTime && ` · ${selected.meetingDay}s, ${selected.meetingTime}`}
              </p>
            )}
          </div>

          {load.status === "loading" && (
            <div className="map-placeholder">
              <Loader2 size={24} className="spin" /> Loading campus map…
            </div>
          )}
          {load.status === "error" && (
            <div className="map-placeholder" role="alert">
              <p>The campus map couldn't load ({load.message}).</p>
              <button type="button" className="btn btn-primary" onClick={retry}>
                Try again
              </button>
            </div>
          )}
          {load.status === "ready" && (
            <MapContainer center={CAMPUS_CENTER} zoom={START_ZOOM} className="map-canvas" scrollWheelZoom>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <GeoJSON
                // Leaflet only applies styles when the layer is created, so re-create it when the highlight changes.
                key={highlighted?.properties.name ?? "none"}
                data={load.buildings}
                // Match by name so every part of a multi-part building turns orange.
                style={(feature) =>
                  highlighted && feature?.properties.name === highlighted.properties.name
                    ? HIGHLIGHT_STYLE
                    : BUILDING_STYLE
                }
                onEachFeature={(feature, layer) => {
                  if (feature.properties.name) layer.bindTooltip(feature.properties.name, { sticky: true });
                }}
              />
              <ZoomToBuilding building={highlighted} />
            </MapContainer>
          )}
        </div>
      </div>
    </section>
  );
}
