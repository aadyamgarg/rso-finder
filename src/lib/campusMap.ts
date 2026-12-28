import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";

/** One campus building outline from OpenStreetMap, with its name ("" if unnamed). */
export type Building = Feature<Polygon | MultiPolygon, { name: string }>;
export type CampusBuildings = FeatureCollection<Polygon | MultiPolygon, { name: string }>;

/** The middle of the main Quad, where the map starts. */
export const CAMPUS_CENTER: [number, number] = [40.1075, -88.2272];

export const BUILDINGS_URL = `${import.meta.env.BASE_URL}campus-buildings.geojson`;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isBuilding(value: unknown): value is Building {
  if (!isObject(value)) return false;
  const { geometry, properties } = value;
  return (
    value.type === "Feature" &&
    isObject(geometry) &&
    (geometry.type === "Polygon" || geometry.type === "MultiPolygon") &&
    isObject(properties) &&
    typeof properties.name === "string"
  );
}

/** Checks the downloaded file really is a list of building outlines. */
export function parseBuildings(value: unknown): CampusBuildings | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const collection = value as Record<string, unknown>;
  if (collection.type !== "FeatureCollection" || !Array.isArray(collection.features)) return undefined;
  return collection.features.every(isBuilding) ? (value as CampusBuildings) : undefined;
}

export function findBuilding(buildings: CampusBuildings, name: string | null): Building | undefined {
  if (!name) return undefined;
  return buildings.features.find((building) => building.properties.name === name);
}

export async function loadBuildings(): Promise<CampusBuildings> {
  const response = await fetch(BUILDINGS_URL);
  if (!response.ok) throw new Error(`Map data request failed (${response.status})`);
  const buildings = parseBuildings(await response.json());
  if (!buildings) throw new Error("Map data was not in the expected format");
  return buildings;
}
