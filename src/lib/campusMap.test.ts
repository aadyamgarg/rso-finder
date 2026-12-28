import { describe, expect, test } from "vitest";
import campusBuildingsFile from "../../public/campus-buildings.geojson?raw";
import { RSOS } from "../data/rsos";
import { findBuilding, parseBuildings } from "./campusMap";

describe("campus map data", () => {
  const buildings = parseBuildings(JSON.parse(campusBuildingsFile));

  test("the bundled building file is valid", () => {
    expect(buildings).toBeDefined();
    expect(buildings!.features.length).toBeGreaterThan(1000);
  });

  test("every club building named in the data exists on the map", () => {
    for (const rso of RSOS) {
      if (rso.building) expect(findBuilding(buildings!, rso.building), rso.name).toBeDefined();
    }
  });
});

describe("parseBuildings", () => {
  test("rejects data that isn't a list of building outlines", () => {
    expect(parseBuildings({ type: "FeatureCollection", features: [{ type: "Feature" }] })).toBeUndefined();
    expect(parseBuildings("not json")).toBeUndefined();
  });
});
