// The Glass Ocean — game state and rules.
//
// You pilot the Moth, a drill-probe on a tether from the surface rig.
// Drive with WASD or arrows (the mouse aims the lamp and can hold E's job
// with a held button), sample six wonders by holding E beside them, ping
// sonar with Space to reveal the nearest wonder, and surface to the lander
// with a full rack. Oxygen drains faster the deeper you go; vents and the
// surface refill it. Rock teeth cost hull. That is the whole contract —
// every system below exists to make the descent tense and the log worth
// reading when you come back up.

import { WORLD, SITES, ROCKS, VENTS, bandAt, depthMetres } from "./world.js";
import { render } from "./render.js";
import { ensureAudio, toggleMute, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

const keys = new Set();
let mouseDown = false;
let mouseX = 640;

function freshState() {
  return {
    mode: "title",
    time: 0,
    elapsed: 0,
    clockText: "0:00",
    probe: { x: WORLD.landerX + 130, y: WORLD.surfaceY + 66, vx: 0, vy: 0, face: 1, tilt: 0 },
    rigX: WORLD.landerX + 130,
    camera: { x: 0, y: 0 },
    oxygen: 100,
    hull: 100,
    found: new Set(),
    log: [],
    scanSite: null,
    scanProgress: 0,
    sonarRings: [],
    sonarCooldown: 0,
    particles: [],
    hurtFlash: 0,
    hurtCooldown: 0,
    alarmTimer: 0,
    heartTimer: 0,
    deepest: 0,
    hint: "",
    nextHint: "",
    loseReason: "",
    venting: false,
  };
}

let state = freshState();

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function burst(x, y, colour, count = 22, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
      r: 1.6 + Math.random() * 3.2, life: 0.9 + Math.random() * 0.7, colour,
    });
  }
}

function nearestSite() {
  let best = null;
  let bestDist = Infinity;
  for (const site of SITES) {
    if (state.found.has(site.id)) continue;
    const d = Math.hypot(site.x - state.probe.x, site.y - state.probe.y);
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return { site: best, dist: bestDist };
}

function collect(site) {
  state.found.add(site.id);
  state.log.push(site);
  state.scanProgress = 0;
  state.scanSite = null;
  burst(site.x, site.y, site.hue, 34, 170);
  sfx.sampled();
  state.hint = state.found.size >= 6
    ? "Rack full — climb home to the lander, pilot."
    : `Sampled: ${site.name} (${state.found.size}/6) — ${site.detail}`;
}

function lose(reason) {
  state.mode = "lose";
  state.loseReason = reason;
  sfx.lose();
}

function update(dt) {
  state.time += dt;
  state.clockText = formatClock(state.elapsed);
  state.hurtFlash = Math.max(0, state.hurtFlash - dt * 1.8);
  state.hurtCooldown = Math.max(0, state.hurtCooldown - dt);
  state.sonarCooldown = Math.max(0, state.sonarCooldown - dt);
  for (const ring of state.sonarRings) ring.r += dt * 430;
  state.sonarRings = state.sonarRings.filter((ring) => ring.r < 760);
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy -= 34 * dt; p.life -= dt * 0.75;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Camera eases toward the Moth, clamped to the cross-section.
  const targetX = Math.min(WORLD.width - 1280, Math.max(0, state.probe.x - 560));
  const targetY = Math.min(WORLD.floorY + 90 - 720, Math.max(0, state.probe.y - 370));
  state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 3.2);
  state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 3.2);
  state.rigX += (state.probe.x - state.rigX) * Math.min(1, dt * 0.55);

  if (state.mode !== "play") return;
  state.elapsed += dt;

  const p = state.probe;
  const thrust = 330;
  let ax = 0, ay = 0;
  if (keys.has("a") || keys.has("arrowleft")) ax -= thrust;
  if (keys.has("d") || keys.has("arrowright")) ax += thrust;
  if (keys.has("w") || keys.has("arrowup")) ay -= thrust;
  if (keys.has("s") || keys.has("arrowdown")) ay += thrust;
  if (ax !== 0) p.face = ax > 0 ? 1 : -1;
  else if (mouseX !== 640) p.face = mouseX > 640 ? 1 : -1;

  // Ocean current: a slow sideways river that strengthens with depth.
  const band = bandAt(p.y);
  if (band === "ocean") ax += Math.sin(state.time * 0.4) * 42;
  // Gentle buoyancy in the ocean, honest gravity in the ice.
  ay += band === "ocean" ? -14 : band === "sky" ? 120 : 26;

  p.vx += ax * dt; p.vy += ay * dt;
  const drag = Math.pow(0.42, dt);
  p.vx *= drag; p.vy *= drag;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 265) { p.vx *= 265 / speed; p.vy *= 265 / speed; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = Math.min(WORLD.width - 60, Math.max(60, p.x));
  p.y = Math.min(WORLD.floorY - 26, Math.max(WORLD.surfaceY - 46, p.y));
  p.tilt += ((Math.max(-0.32, Math.min(0.32, p.vy * 0.0011)) * p.face) - p.tilt) * Math.min(1, dt * 5);
  state.deepest = Math.max(state.deepest, depthMetres(p.y));

  // Oxygen: the deeper the band, the faster the tank empties. The surface
  // and the vents are the only refills, and both ask you to stop exploring.
  const drain = { sky: -26, ice: 1.55, rock: 2.15, ocean: 2.85 }[band];
  state.venting = false;
  for (const vent of VENTS) {
    if (Math.hypot(vent.x - p.x, vent.y - p.y) < 58) {
      state.venting = true;
      state.oxygen = Math.min(100, state.oxygen + dt * 9);
      if (Math.random() < dt * 6) burst(p.x, p.y - 18, "#bfeaff", 2, 42);
    }
  }
  if (!state.venting) state.oxygen = Math.min(100, Math.max(0, state.oxygen - drain * dt));
  if (state.oxygen < 26) {
    state.alarmTimer -= dt;
    if (state.alarmTimer <= 0) { sfx.alarm(); state.alarmTimer = 2.4; }
  }
  if (state.oxygen <= 0) {
    lose("The oxygen ran out in the dark below the ice. The tether reels in an empty Moth, and the log ends where the air did.");
    return;
  }

  // Rock teeth.
  if (state.hurtCooldown <= 0) {
    for (const rock of ROCKS) {
      const d = Math.hypot(rock.x - p.x, rock.y - p.y);
      if (d < rock.r * 0.82 + 26) {
        const push = Math.atan2(p.y - rock.y, p.x - rock.x);
        p.vx = Math.cos(push) * 210; p.vy = Math.sin(push) * 210;
        state.hull = Math.max(0, state.hull - 11);
        state.hurtFlash = 1;
        state.hurtCooldown = 1.1;
        burst(p.x, p.y, "#ffb35c", 16, 150);
        sfx.bump();
        state.hint = "Hull scraped on rock teeth — the short way always charges.";
        break;
      }
    }
  }
  if (state.hull <= 0) {
    lose("The hull gave way against the rock. Six wonders keep their secrets, and the ocean closes over the Moth like a held breath.");
    return;
  }

  // Sampling: hold E (or the mouse) inside a site's ring.
  const { site, dist } = nearestSite();
  const sampling = keys.has("e") || mouseDown;
  if (site && dist < 96) {
    state.nextHint = `Next: ${site.name} — ${site.kind.toLowerCase()}, ${depthMetres(site.y)} m down`;
    if (sampling) {
      if (state.scanSite !== site) { state.scanSite = site; state.scanProgress = 0; }
      state.scanProgress += dt / 1.7;
      if (Math.random() < dt * 9) sfx.scanTick(state.scanProgress);
      if (Math.random() < dt * 14) burst(site.x, site.y, site.hue, 2, 70);
      state.hint = `Sampling ${site.name}… ${Math.min(99, Math.floor(state.scanProgress * 100))}%`;
      if (state.scanProgress >= 1) collect(site);
    } else {
      state.hint = `Hold E / mouse — sample ${site.name}`;
      state.scanProgress = Math.max(0, state.scanProgress - dt * 0.6);
    }
  } else {
    state.scanSite = null;
    state.scanProgress = Math.max(0, state.scanProgress - dt);
    if (site) {
      const metres = Math.round(dist * 4.2);
      const arrow = site.x > p.x ? "→" : "←";
      const vert = site.y > p.y + 60 ? "deeper" : site.y < p.y - 60 ? "shallower" : "level";
      state.nextHint = `Next wonder: ${site.name} ${arrow} ${metres} m, ${vert} · Space = sonar`;
      if (!state.hint.startsWith("Sampled") && !state.hint.startsWith("Hull")) state.hint = "";
    } else {
      state.nextHint = "All six sampled — the lander is up and to the left.";
    }
  }

  // The Heart beats through the hull when you are near it.
  const heart = SITES.find((s) => s.id === "heart");
  if (Math.hypot(heart.x - p.x, heart.y - p.y) < 420) {
    state.heartTimer -= dt;
    if (state.heartTimer <= 0) { sfx.heart(); state.heartTimer = 11; }
  }

  // Home: surface beside the lander with a full rack.
  const homeDist = Math.hypot(WORLD.landerX - p.x, (WORLD.surfaceY - 30) - p.y);
  if (state.found.size >= 6 && homeDist < 150) {
    state.mode = "win";
    burst(p.x, p.y, "#5cf2b8", 60, 230);
    sfx.win();
  } else if (homeDist < 130 && p.y < WORLD.surfaceY + 40) {
    state.oxygen = Math.min(100, state.oxygen + dt * 22);
    state.hull = Math.min(100, state.hull + dt * 5);
    if (state.found.size < 6) state.hint = "Docked: oxygen and hull refilling. The deep is still down there.";
  }
}

function pingSonar() {
  if (state.mode !== "play" || state.sonarCooldown > 0) return;
  state.sonarCooldown = 1.4;
  state.sonarRings.push({ x: state.probe.x, y: state.probe.y, r: 30 });
  sfx.sonar();
  const { site, dist } = nearestSite();
  if (site) {
    state.hint = `Sonar: ${site.name} answers from ${Math.round(dist * 4.2)} m away.`;
    burst(site.x, site.y, site.hue, 10, 60);
  }
}

function startDive() {
  ensureAudio();
  if (state.mode === "title") { state.mode = "play"; sfx.click(); }
}

function restart() {
  const keepTime = state.time;
  state = freshState();
  state.time = keepTime;
  state.mode = "play";
  ensureAudio();
  sfx.click();
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === "enter" && state.mode === "title") startDive();
  else if (key === "r" && state.mode !== "title") restart();
  else if (key === "p" && (state.mode === "play" || state.mode === "pause")) {
    state.mode = state.mode === "play" ? "pause" : "play";
  } else if (key === "m") {
    state.hint = toggleMute() ? "Sound muted." : "Sound on.";
  } else if (key === " ") pingSonar();
  keys.add(key);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  mouseDown = true;
  const rect = canvas.getBoundingClientRect();
  mouseX = (event.clientX - rect.left) / rect.width * 1280;
  if (state.mode === "title") startDive();
});
window.addEventListener("pointerup", () => { mouseDown = false; });
canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouseX = (event.clientX - rect.left) / rect.width * 1280;
});

// Deterministic screenshot states: ?shot=cover|sonar|ocean|return lays out
// a composed moment of the real game — same code, same HUD, no fakery —
// so the screenshots are honest renders of play.
function applyShot(name) {
  state.mode = "play";
  state.elapsed = 214;
  const byId = (id) => SITES.find((s) => s.id === id);
  const place = (x, y, face = 1) => {
    state.probe.x = x; state.probe.y = y; state.probe.face = face;
    state.rigX = x;
    state.camera.x = Math.min(WORLD.width - 1280, Math.max(0, x - 560));
    state.camera.y = Math.min(WORLD.floorY + 90 - 720, Math.max(0, y - 370));
  };
  const grant = (ids) => {
    for (const id of ids) { state.found.add(id); state.log.push(byId(id)); }
  };
  if (name === "cover") {
    grant(["choir", "reef", "smoker", "probe"]);
    state.oxygen = 64; state.hull = 84;
    place(1575, 1255, -1);
    state.scanSite = byId("heart");
    state.scanProgress = 0.62;
    state.hint = "Sampling Heart of Veyra… 62%";
    state.nextHint = "Next: Heart of Veyra — deep anomaly, 4704 m down";
  } else if (name === "sonar") {
    grant(["choir"]);
    state.oxygen = 84; state.hull = 96;
    place(1020, 520);
    state.sonarRings.push({ x: 1020, y: 520, r: 210 }, { x: 1020, y: 520, r: 360 });
    state.hint = "Sonar: Amber Fossil Reef answers from 700 m away.";
    state.nextHint = "Next wonder: Amber Fossil Reef → 700 m, level · Space = sonar";
  } else if (name === "ocean") {
    grant(["choir", "reef", "smoker", "probe"]);
    state.oxygen = 58; state.hull = 81;
    place(1830, 1210);
    state.scanSite = byId("kelp");
    state.scanProgress = 0.45;
    state.hint = "Sampling Glass Kelp Forest… 45%";
    state.nextHint = "Next: Glass Kelp Forest — living forest, 4074 m down";
  } else if (name === "return") {
    grant(["choir", "reef", "smoker", "probe", "kelp", "heart"]);
    state.oxygen = 34; state.hull = 67;
    place(560, 300, -1);
    state.hint = "Rack full — climb home to the lander, pilot.";
    state.nextHint = "All six sampled — the lander is up and to the left.";
  }
  state.deepest = depthMetres(state.probe.y);
  state.time = 12.4;
}

if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { state.time += dt * 0.25; }
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
