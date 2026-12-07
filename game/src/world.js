// The Glass Ocean — world data for the moon of Veyra.
//
// Veyra is an ice moon with a warm ocean sealed under kilometres of ice.
// The expedition lander sits on the surface; the drill-probe Moth descends
// on a tether through three bands — singing ice, black rock, glass ocean —
// sampling six wonders before its oxygen runs out. Everything here is
// original: names, places, creatures and layout were invented for this game.

export const WORLD = {
  width: 2600,          // world units across the cross-section
  surfaceY: 210,        // y of the ice surface
  iceBottomY: 640,      // ice gives way to rock
  oceanTopY: 1010,      // rock gives way to the hidden ocean
  floorY: 1420,         // ocean floor
  landerX: 360,         // where the expedition landed
};

// The six sample sites, shallow to deep. Each carries the line that lands
// in the discovery log, so the log reads like a field journal, not a score.
export const SITES = [
  {
    id: "choir", name: "Singing Ice Choir", kind: "Ice formation",
    x: 620, y: 430, hue: "#8fe8ff", glyph: "♪",
    note: "Ice columns hum in thirds.",
    detail: "Frozen gas reeds, tuned by a century of pressure.",
  },
  {
    id: "reef", name: "Amber Fossil Reef", kind: "Fossil bed",
    x: 1180, y: 560, hue: "#ffb35c", glyph: "◆",
    note: "Shells older than the ice itself.",
    detail: "A shoreline from when Veyra had an open sky.",
  },
  {
    id: "smoker", name: "Black Smoker Garden", kind: "Hydrothermal vent",
    x: 820, y: 880, hue: "#ff7a59", glyph: "▲",
    note: "Chimneys bloom white crabs.",
    detail: "Heat and chemistry enough to feed a whole sea.",
  },
  {
    id: "probe", name: "Sunken Probe Ilyra", kind: "Lost machine",
    x: 1720, y: 800, hue: "#c9b8ff", glyph: "✦",
    note: "Ilyra blinked once. Her log ends mid-sentence.",
    detail: "The first probe down. She found the ocean first.",
  },
  {
    id: "kelp", name: "Glass Kelp Forest", kind: "Living forest",
    x: 2050, y: 1180, hue: "#5cf2b8", glyph: "♣",
    note: "Kelp rings like bells in the current.",
    detail: "Photosynthesis without a sun — it eats vent-light.",
  },
  {
    id: "heart", name: "Heart of Veyra", kind: "Deep anomaly",
    x: 1420, y: 1330, hue: "#ff5c8a", glyph: "♥",
    note: "It beats every eleven seconds.",
    detail: "Whatever it is, the whole ocean keeps its time.",
  },
];

// Rock teeth that bite the hull. Placed to make the deep routes a choice:
// the safe way is long, the short way costs paint and plating.
export const ROCKS = [
  { x: 470, y: 520, r: 46 }, { x: 940, y: 470, r: 38 },
  { x: 1420, y: 620, r: 54 }, { x: 1960, y: 540, r: 42 },
  { x: 620, y: 760, r: 50 }, { x: 1120, y: 820, r: 44 },
  { x: 1520, y: 960, r: 58 }, { x: 2220, y: 900, r: 48 },
  { x: 980, y: 1120, r: 40 }, { x: 1820, y: 1260, r: 52 },
  { x: 420, y: 1080, r: 44 }, { x: 2380, y: 1180, r: 46 },
];

// Oxygen vents: cracks where surface air sighs down the ice. Parking the
// Moth in a vent refills oxygen slowly — a lifeline, never a full tank.
export const VENTS = [
  { x: 900, y: 360 }, { x: 1600, y: 470 }, { x: 2280, y: 390 },
  { x: 560, y: 980 }, { x: 1980, y: 1060 },
];

// Ambient ocean life. Pure decoration with honest motion: each creature
// swims a lazy ellipse and pulses its lantern, so the deep feels inhabited
// even before the player finds a single site.
export const CREATURES = [
  { x: 700, y: 1180, r: 26, hue: "#7ce7ff", speed: 0.21, phase: 0.4 },
  { x: 1150, y: 1260, r: 34, hue: "#ffb3d9", speed: 0.16, phase: 2.1 },
  { x: 1650, y: 1140, r: 22, hue: "#a8ffc9", speed: 0.26, phase: 4.0 },
  { x: 2200, y: 1300, r: 40, hue: "#ffe29a", speed: 0.12, phase: 1.2 },
  { x: 920, y: 1340, r: 18, hue: "#c9b8ff", speed: 0.31, phase: 5.3 },
  { x: 1900, y: 1210, r: 24, hue: "#8fe8ff", speed: 0.19, phase: 3.4 },
];

// Deterministic scatter for stars, ice crystals and floor shells. A seeded
// generator keeps every screenshot state reproducible frame for frame.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makeScatter(seed, count, x0, x1, y0, y1) {
  const rand = seededRandom(seed);
  const dots = [];
  for (let i = 0; i < count; i++) {
    dots.push({
      x: x0 + rand() * (x1 - x0),
      y: y0 + rand() * (y1 - y0),
      r: 0.8 + rand() * 2.4,
      tw: rand() * Math.PI * 2,
    });
  }
  return dots;
}

// Which band a depth belongs to — drives oxygen drain, current and colour.
export function bandAt(y) {
  if (y < WORLD.surfaceY) return "sky";
  if (y < WORLD.iceBottomY) return "ice";
  if (y < WORLD.oceanTopY) return "rock";
  return "ocean";
}

export function depthMetres(y) {
  return Math.max(0, Math.round((y - WORLD.surfaceY) * 4.2));
}
