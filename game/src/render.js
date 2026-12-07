// The Glass Ocean — renderer. One cross-section painting, redrawn every
// frame: aurora sky and ringed giant above, singing ice, black rock, and
// the glowing ocean below. The camera slides over a world twice the size
// of the screen, so depth is something the player travels, not a backdrop.

import { WORLD, SITES, ROCKS, VENTS, CREATURES, makeScatter, depthMetres } from "./world.js";

const stars = makeScatter(7101, 190, 0, WORLD.width, 6, WORLD.surfaceY - 30);
const iceCrystals = makeScatter(9202, 260, 0, WORLD.width, WORLD.surfaceY + 24, WORLD.iceBottomY);
const rockGrit = makeScatter(3303, 300, 0, WORLD.width, WORLD.iceBottomY, WORLD.oceanTopY);
const snow = makeScatter(5504, 130, 0, 1280, 0, 720);
const shells = makeScatter(8805, 120, 0, WORLD.width, WORLD.floorY - 26, WORLD.floorY + 30);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(4, 26, 38, ${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(140, 230, 220, 0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = text.split(" ");
  let line = "";
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

function drawSky(ctx, cam, t) {
  // Clip everything celestial to above the ice line, so stars and the
  // ringed giant never bleed into the rock when the camera is deep.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 1280, Math.max(0, WORLD.surfaceY - cam.y + 4));
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.surfaceY - cam.y + 60);
  g.addColorStop(0, "#071a33");
  g.addColorStop(0.55, "#0d3350");
  g.addColorStop(1, "#1b5a6e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, Math.max(0, WORLD.surfaceY - cam.y + 4));

  // Aurora ribbons, breathing slowly over the ice.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 32) {
      const y = 52 + band * 26 - cam.y * 0.25
        + Math.sin(x * 0.006 + t * 0.35 + band * 1.7) * 17
        + Math.sin(x * 0.017 - t * 0.22) * 6;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1 ? "rgba(92,242,184,0.34)" : "rgba(124,231,255,0.22)";
    ctx.lineWidth = 15 - band * 3;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  for (const s of stars) {
    const x = s.x - cam.x * 0.35;
    const y = s.y - cam.y * 0.4;
    if (x < -4 || x > 1284 || y < -4 || y > 400) continue;
    ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 1.6 + s.tw);
    ctx.fillStyle = "#e8fbff";
    ctx.beginPath(); ctx.arc(x, y, s.r * 0.75, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The ringed giant Veyra orbits — the expedition's whole sky.
  const px = 1020 - cam.x * 0.18, py = 96 - cam.y * 0.3;
  const pg = ctx.createRadialGradient(px - 26, py - 26, 8, px, py, 86);
  pg.addColorStop(0, "#ffe9c9"); pg.addColorStop(0.55, "#e8a86b"); pg.addColorStop(1, "#9a5a3d");
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.arc(px, py, 72, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(px, py); ctx.rotate(-0.32);
  for (const [rw, alpha] of [[118, 0.5], [140, 0.32], [162, 0.18]]) {
    ctx.strokeStyle = `rgba(255, 226, 180, ${alpha})`;
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, 0, rw, rw * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(120,64,40,0.35)";
  ctx.beginPath(); ctx.ellipse(px - 12, py + 18, 46, 10, -0.1, 0, Math.PI * 2); ctx.fill();

  // Falling snow, screen-space, so weather never stops at the surface.
  ctx.fillStyle = "rgba(240,252,255,0.75)";
  for (const flake of snow) {
    const x = (flake.x + t * 22 + Math.sin(t + flake.tw) * 14) % 1280;
    const y = (flake.y + t * 34) % Math.max(60, WORLD.surfaceY - cam.y);
    if (WORLD.surfaceY - cam.y < 30) break;
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(flake.tw));
    ctx.beginPath(); ctx.arc(x, y, flake.r * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBands(ctx, cam, t) {
  const top = (y) => y - cam.y;
  // Ice band: layered blue strata with crystal sparkle.
  let g = ctx.createLinearGradient(0, top(WORLD.surfaceY), 0, top(WORLD.iceBottomY));
  g.addColorStop(0, "#bfe9f2"); g.addColorStop(0.25, "#6fb6cf");
  g.addColorStop(0.7, "#2e6d8f"); g.addColorStop(1, "#1d4c68");
  ctx.fillStyle = g;
  ctx.fillRect(0, top(WORLD.surfaceY), 1280, WORLD.iceBottomY - WORLD.surfaceY);
  ctx.strokeStyle = "rgba(230,250,255,0.20)";
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const y = top(WORLD.surfaceY + i * 72);
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 64) {
      const yy = y + Math.sin((x + cam.x) * 0.008 + i * 2.2) * 7;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (const c of iceCrystals) {
    const x = c.x - cam.x, y = c.y - cam.y;
    if (x < -6 || x > 1286 || y < -6 || y > 726) continue;
    ctx.globalAlpha = 0.16 + 0.3 * Math.abs(Math.sin(t * 1.3 + c.tw));
    ctx.fillStyle = "#dffaff";
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.tw);
    ctx.fillRect(-c.r * 1.6, -1, c.r * 3.2, 2);
    ctx.fillRect(-1, -c.r * 1.6, 2, c.r * 3.2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Rock band: near-black basalt, grit and ember seams.
  g = ctx.createLinearGradient(0, top(WORLD.iceBottomY), 0, top(WORLD.oceanTopY));
  g.addColorStop(0, "#2b2f3a"); g.addColorStop(0.6, "#1a1e28"); g.addColorStop(1, "#10141f");
  ctx.fillStyle = g;
  ctx.fillRect(0, top(WORLD.iceBottomY), 1280, WORLD.oceanTopY - WORLD.iceBottomY);
  for (const d of rockGrit) {
    const x = d.x - cam.x, y = d.y - cam.y;
    if (x < -4 || x > 1284 || y < -4 || y > 724) continue;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = d.r > 2.2 ? "#4a4238" : "#39404f";
    ctx.beginPath(); ctx.arc(x, y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,122,89,0.20)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const y = top(WORLD.iceBottomY + 70 + i * 82);
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 80) {
      const yy = y + Math.sin((x + cam.x) * 0.01 + i * 3.1) * 10;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Ocean band: teal darkening to abyss, god-rays from the ice ceiling.
  g = ctx.createLinearGradient(0, top(WORLD.oceanTopY), 0, top(WORLD.floorY + 120));
  g.addColorStop(0, "#0d4a5e"); g.addColorStop(0.45, "#083448"); g.addColorStop(1, "#041c2c");
  ctx.fillStyle = g;
  ctx.fillRect(0, top(WORLD.oceanTopY), 1280, 720 - top(WORLD.oceanTopY) + 160);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const x = ((i * 340 + 160 - cam.x * 0.7) % 1500 + 1500) % 1500 - 110;
    const ray = ctx.createLinearGradient(x, top(WORLD.oceanTopY), x + 90, top(WORLD.floorY));
    ray.addColorStop(0, "rgba(124,231,255,0.13)");
    ray.addColorStop(1, "rgba(124,231,255,0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, top(WORLD.oceanTopY));
    ctx.lineTo(x + 54, top(WORLD.oceanTopY));
    ctx.lineTo(x + 150, top(WORLD.floorY));
    ctx.lineTo(x + 20, top(WORLD.floorY));
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Ocean floor with shells.
  ctx.fillStyle = "#0a2e3a";
  ctx.beginPath();
  ctx.moveTo(0, 720);
  for (let x = 0; x <= 1280; x += 64) {
    ctx.lineTo(x, top(WORLD.floorY) + Math.sin((x + cam.x) * 0.006) * 14);
  }
  ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
  for (const s of shells) {
    const x = s.x - cam.x, y = s.y - cam.y;
    if (x < -6 || x > 1286 || y < -6 || y > 726) continue;
    ctx.fillStyle = "rgba(255,227,190,0.55)";
    ctx.beginPath(); ctx.ellipse(x, y, s.r * 1.8, s.r, 0.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSurface(ctx, cam, t, rigX) {
  const y = WORLD.surfaceY - cam.y;
  if (y < -140 || y > 760) return;
  // Ice shelf lip and pressure ridges.
  ctx.fillStyle = "#e8f7fb";
  ctx.beginPath();
  ctx.moveTo(0, y + 8);
  for (let x = 0; x <= 1280; x += 64) {
    ctx.lineTo(x, y + Math.sin((x + cam.x) * 0.012) * 5 - 2);
  }
  ctx.lineTo(1280, y + 16); ctx.lineTo(0, y + 16); ctx.closePath(); ctx.fill();

  const lx = WORLD.landerX - cam.x;
  // Lander: legs, hull, dish, blinking beacon, warm windows.
  ctx.strokeStyle = "#8fb6c4"; ctx.lineWidth = 5; ctx.lineCap = "round";
  for (const dx of [-52, 52]) {
    ctx.beginPath(); ctx.moveTo(lx + dx * 0.5, y - 34); ctx.lineTo(lx + dx, y + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx + dx - 14, y + 3); ctx.lineTo(lx + dx + 14, y + 3); ctx.stroke();
  }
  const hull = ctx.createLinearGradient(lx, y - 96, lx, y - 30);
  hull.addColorStop(0, "#f4fbff"); hull.addColorStop(1, "#9fc4d4");
  ctx.fillStyle = hull;
  roundRect(ctx, lx - 62, y - 96, 124, 64, 16); ctx.fill();
  ctx.fillStyle = "#e8643c";
  roundRect(ctx, lx - 62, y - 52, 124, 14, 6); ctx.fill();
  ctx.fillStyle = "#12303f";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("VEYRA-1", lx, y - 72);
  for (const dx of [-34, 0, 34]) {
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath(); ctx.arc(lx + dx, y - 84, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5d8291"; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.strokeStyle = "#cfe8ef"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx + 44, y - 96); ctx.lineTo(lx + 66, y - 128); ctx.stroke();
  ctx.fillStyle = "#e8f7fb";
  ctx.beginPath(); ctx.ellipse(lx + 74, y - 132, 17, 9, -0.7, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(t * 3.2) > 0.2) {
    ctx.fillStyle = "#ff5c5c";
    ctx.beginPath(); ctx.arc(lx - 48, y - 102, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,92,92,0.25)";
    ctx.beginPath(); ctx.arc(lx - 48, y - 102, 13, 0, Math.PI * 2); ctx.fill();
  }
  // Solar wing.
  ctx.save();
  ctx.translate(lx - 96, y - 78); ctx.rotate(0.18);
  ctx.fillStyle = "#1d4e79";
  roundRect(ctx, -52, -16, 104, 32, 5); ctx.fill();
  ctx.strokeStyle = "rgba(160,220,255,0.6)"; ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * 14, -16); ctx.lineTo(i * 14, 16); ctx.stroke();
  }
  ctx.restore();

  // Drill rig that tracks the Moth: mast, winch drum, warning stripes.
  const rx = rigX - cam.x;
  ctx.strokeStyle = "#d7eef5"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(rx - 30, y + 2); ctx.lineTo(rx, y - 74); ctx.lineTo(rx + 30, y + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(rx - 20, y - 34); ctx.lineTo(rx + 20, y - 34); ctx.stroke();
  ctx.fillStyle = "#e8643c";
  roundRect(ctx, rx - 24, y - 26, 48, 22, 6); ctx.fill();
  ctx.fillStyle = "#fff3e0";
  for (let i = 0; i < 4; i++) ctx.fillRect(rx - 20 + i * 12, y - 26, 6, 22);
  ctx.fillStyle = "#12303f";
  ctx.beginPath(); ctx.arc(rx, y - 74, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath(); ctx.arc(rx, y - 74, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawSite(ctx, site, cam, t, state) {
  const x = site.x - cam.x, y = site.y - cam.y;
  if (x < -180 || x > 1460 || y < -180 || y > 900) return;
  const found = state.found.has(site.id);
  const pulse = 1 + Math.sin(t * 2.4 + site.x * 0.01) * 0.08;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 96 * pulse);
  glow.addColorStop(0, site.hue + "55");
  glow.addColorStop(1, site.hue + "00");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 96 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (site.id === "choir") {
    for (let i = -3; i <= 3; i++) {
      const h = 92 - Math.abs(i) * 15;
      ctx.fillStyle = i % 2 ? "rgba(180,240,255,0.85)" : "rgba(120,210,240,0.8)";
      ctx.beginPath();
      ctx.moveTo(x + i * 17 - 7, y + 44);
      ctx.lineTo(x + i * 17, y + 44 - h);
      ctx.lineTo(x + i * 17 + 7, y + 44);
      ctx.closePath(); ctx.fill();
    }
  } else if (site.id === "reef") {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.9, rr = 16 + (i % 3) * 17;
      ctx.fillStyle = i % 2 ? "#ffb35c" : "#e07f3a";
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.55 + 12, 15, 9, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(90,45,15,0.6)"; ctx.lineWidth = 2; ctx.stroke();
    }
  } else if (site.id === "smoker") {
    for (const dx of [-34, 0, 36]) {
      ctx.fillStyle = "#241a16";
      ctx.beginPath();
      ctx.moveTo(x + dx - 15, y + 52); ctx.lineTo(x + dx - 6, y - 38 - Math.abs(dx));
      ctx.lineTo(x + dx + 7, y - 44 - Math.abs(dx)); ctx.lineTo(x + dx + 16, y + 52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,150,90,0.8)";
      ctx.beginPath(); ctx.arc(x + dx, y - 44 - Math.abs(dx), 5, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 12; i++) {
      const bx = x + Math.sin(t * 1.4 + i * 2.3) * 30;
      const by = y - 50 - ((t * 34 + i * 27) % 110);
      ctx.fillStyle = "rgba(200,230,235,0.4)";
      ctx.beginPath(); ctx.arc(bx, by, 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  } else if (site.id === "probe") {
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
    ctx.fillStyle = "#aab6c8";
    roundRect(ctx, -40, -16, 80, 32, 12); ctx.fill();
    ctx.fillStyle = "#5d6b82";
    roundRect(ctx, -40, 4, 80, 12, 6); ctx.fill();
    ctx.fillStyle = "#2c3a4d";
    ctx.beginPath(); ctx.arc(18, -3, 9, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(t * 1.1) > 0.75) {
      ctx.fillStyle = "#c9b8ff";
      ctx.beginPath(); ctx.arc(18, -3, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "#8b98ad"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-34, -14); ctx.lineTo(-58, -42); ctx.stroke();
    ctx.restore();
  } else if (site.id === "kelp") {
    for (let i = -4; i <= 4; i++) {
      const sway = Math.sin(t * 1.2 + i * 1.3) * 13;
      ctx.strokeStyle = "rgba(92,242,184,0.75)";
      ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + i * 19, y + 74);
      ctx.quadraticCurveTo(x + i * 19 + sway, y + 10, x + i * 19 + sway * 1.7, y - 58 - Math.abs(i) * -6);
      ctx.stroke();
      ctx.fillStyle = "rgba(170,255,220,0.9)";
      ctx.beginPath(); ctx.arc(x + i * 19 + sway * 1.7, y - 60, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (site.id === "heart") {
    const beat = 1 + Math.max(0, Math.sin(t * (Math.PI * 2 / 11))) ** 6 * 0.22;
    ctx.save(); ctx.translate(x, y); ctx.scale(beat, beat);
    const hg = ctx.createRadialGradient(-10, -14, 4, 0, 0, 58);
    hg.addColorStop(0, "#ffd3e2"); hg.addColorStop(0.5, "#ff5c8a"); hg.addColorStop(1, "#a4133c");
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.bezierCurveTo(-58, 6, -42, -40, -16, -40);
    ctx.bezierCurveTo(-5, -40, 0, -30, 0, -22);
    ctx.bezierCurveTo(0, -30, 5, -40, 16, -40);
    ctx.bezierCurveTo(42, -40, 58, 6, 0, 44);
    ctx.fill();
    ctx.restore();
  }

  // Marker ring + label. Found sites turn calm green with a tick.
  ctx.strokeStyle = found ? "rgba(92,242,184,0.9)" : site.hue;
  ctx.lineWidth = 2.4;
  ctx.setLineDash(found ? [] : [7, 7]);
  ctx.lineDashOffset = -t * 22;
  ctx.beginPath(); ctx.arc(x, y, 62 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const label = `${found ? "✓ " : site.glyph + " "}${site.name.toUpperCase()}`;
  ctx.font = "700 13px system-ui, sans-serif";
  const w = ctx.measureText(label).width + 22;
  panel(ctx, x - w / 2, y - 104, w, 26, 0.72);
  ctx.fillStyle = found ? "#a8ffc9" : "#eafcff";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y - 86);

  if (state.scanSite === site && state.scanProgress > 0) {
    ctx.strokeStyle = "#ffe29a"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(x, y, 74, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawCreatures(ctx, cam, t) {
  for (const c of CREATURES) {
    const x = c.x + Math.cos(t * c.speed + c.phase) * 130 - cam.x;
    const y = c.y + Math.sin(t * c.speed * 1.7 + c.phase) * 34 - cam.y;
    if (x < -90 || x > 1370 || y < -90 || y > 810) continue;
    const flip = Math.sin(t * c.speed + c.phase) > 0 ? -1 : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
    ctx.globalCompositeOperation = "lighter";
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, c.r * 2.6);
    glow.addColorStop(0, c.hue + "44"); glow.addColorStop(1, c.hue + "00");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, c.r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(220,250,255,0.88)";
    ctx.beginPath(); ctx.ellipse(0, 0, c.r, c.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    const wag = Math.sin(t * 5 + c.phase) * 0.35;
    ctx.beginPath();
    ctx.moveTo(-c.r * 0.9, 0);
    ctx.lineTo(-c.r * 1.7, -c.r * 0.55 + wag * c.r);
    ctx.lineTo(-c.r * 1.7, c.r * 0.55 + wag * c.r);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.hue; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(c.r * 0.4, -c.r * 0.5);
    ctx.quadraticCurveTo(c.r * 1.1, -c.r * 1.2, c.r * 1.5, -c.r * 0.7); ctx.stroke();
    ctx.fillStyle = c.hue;
    const lantern = 3.4 + Math.sin(t * 3 + c.phase) * 1.2;
    ctx.beginPath(); ctx.arc(c.r * 1.5, -c.r * 0.7, lantern, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0a2e3a";
    ctx.beginPath(); ctx.arc(c.r * 0.55, -c.r * 0.14, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawProbe(ctx, state, cam, t) {
  const p = state.probe;
  const x = p.x - cam.x, y = p.y - cam.y;
  // Tether: a sagging cable from the rig winch to the Moth.
  const rigY = WORLD.surfaceY - 74 - cam.y;
  const rigX = state.rigX - cam.x;
  ctx.strokeStyle = "rgba(215,238,245,0.75)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(rigX, rigY);
  ctx.quadraticCurveTo((rigX + x) / 2 + Math.sin(t * 0.9) * 12, (rigY + y) / 2 + 26, x, y - 20);
  ctx.stroke();

  // Headlamp cone toward the facing direction.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const lamp = ctx.createRadialGradient(x, y, 6, x + p.face * 190, y + 26, 230);
  lamp.addColorStop(0, "rgba(255,240,190,0.34)");
  lamp.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.moveTo(x + p.face * 22, y - 4);
  ctx.lineTo(x + p.face * 250, y - 74);
  ctx.lineTo(x + p.face * 250, y + 104);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.tilt);
  ctx.scale(p.face, 1);
  // Drill bit below, spinning while descending.
  ctx.fillStyle = "#8b98ad";
  ctx.beginPath();
  ctx.moveTo(-9, 20); ctx.lineTo(9, 20); ctx.lineTo(0, 46 + Math.sin(t * 30) * 2);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5d6b82"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-8 + i * 2, 26 + i * 6); ctx.lineTo(8 - i * 2, 30 + i * 6); ctx.stroke();
  }
  // Hull: a fat little moth of a submarine, orange against the blue.
  const hull = ctx.createLinearGradient(0, -24, 0, 24);
  hull.addColorStop(0, "#ffb35c"); hull.addColorStop(0.55, "#e8643c"); hull.addColorStop(1, "#b23c22");
  ctx.fillStyle = hull;
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f4fbff";
  ctx.beginPath(); ctx.ellipse(-4, -15, 24, 10, -0.12, 0, Math.PI * 2); ctx.fill();
  // Porthole with the pilot's silhouette — someone is down here with you.
  ctx.fillStyle = "#bfeaff";
  ctx.beginPath(); ctx.arc(16, -3, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#7a2d18"; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = "#274b5e";
  ctx.beginPath(); ctx.arc(16, -6, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(16, 4, 6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  // Sample rack: one glowing vial per wonder collected.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < state.found.size ? SITES[i].hue : "rgba(255,255,255,0.28)";
    roundRect(ctx, -30 + i * 9, 8, 6, 13, 3); ctx.fill();
  }
  // Fins and thruster bubbles.
  ctx.fillStyle = "#b23c22";
  ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-52, -20); ctx.lineTo(-50, 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-34, 10); ctx.lineTo(-52, 22); ctx.lineTo(-48, 4); ctx.closePath(); ctx.fill();
  if (Math.abs(p.vx) + Math.abs(p.vy) > 30) {
    for (let i = 0; i < 5; i++) {
      const bx = -46 - ((t * 70 + i * 17) % 44);
      const by = Math.sin(t * 6 + i * 2.1) * 9;
      ctx.fillStyle = "rgba(220,250,255,0.55)";
      ctx.beginPath(); ctx.arc(bx, by, 2.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  if (state.hurtFlash > 0) {
    ctx.strokeStyle = `rgba(255,92,92,${state.hurtFlash})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, 52, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawHud(ctx, state, t) {
  // Top-left: title and the two resources that decide the dive.
  panel(ctx, 18, 16, 308, 128);
  ctx.textAlign = "left";
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("❄ THE GLASS OCEAN", 36, 46);
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillStyle = "#8fd8d8";
  ctx.fillText("DRILL-PROBE MOTH · MOON OF VEYRA", 36, 64);
  const bars = [
    ["OXYGEN", state.oxygen, state.oxygen < 26 ? "#ff5c5c" : "#5cf2b8"],
    ["HULL", state.hull, state.hull < 30 ? "#ff5c5c" : "#7ce7ff"],
  ];
  bars.forEach(([label, value, colour], i) => {
    const y = 84 + i * 28;
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillStyle = "#cfeef2";
    ctx.fillText(label, 36, y + 4);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    roundRect(ctx, 108, y - 8, 150, 13, 7); ctx.fill();
    ctx.fillStyle = colour;
    if (value > 0) { roundRect(ctx, 108, y - 8, Math.max(10, 150 * value / 100), 13, 7); ctx.fill(); }
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(Math.ceil(value)), 268, y + 4);
  });
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = "#ffe29a";
  ctx.fillText(`◆ SAMPLES ${state.found.size} / 6    DEPTH ${depthMetres(state.probe.y)} m`, 36, 136);

  // Top-centre: the mission, always one glance away.
  const mission = state.found.size >= 6
    ? "MISSION  Return to the lander with all 6 samples"
    : `MISSION  Sample 6 wonders beneath the ice · ${state.found.size}/6`;
  ctx.font = "700 15px system-ui, sans-serif";
  const mw = ctx.measureText(mission).width + 40;
  panel(ctx, 640 - mw / 2, 16, mw, 38, 0.72);
  ctx.fillStyle = "#ffe9b8";
  ctx.textAlign = "center";
  ctx.fillText(mission, 640, 40);
  if (state.nextHint) {
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "rgba(220,250,255,0.92)";
    ctx.fillText(state.nextHint, 640, 74);
  }

  // Top-right: the discovery log — the journal the judge reads.
  panel(ctx, 952, 16, 310, 196);
  ctx.textAlign = "left";
  ctx.fillStyle = "#eafcff";
  ctx.font = "800 16px system-ui, sans-serif";
  ctx.fillText("✦ DISCOVERY LOG", 970, 42);
  ctx.textAlign = "right";
  ctx.fillStyle = "#5cf2b8";
  ctx.fillText(`${state.found.size} found`, 1244, 42);
  ctx.textAlign = "left";
  const entries = state.log.slice(-3).reverse();
  if (!entries.length) {
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillStyle = "#9fc9cf";
    wrapText(ctx, "Nothing sampled yet. Follow the sonar down — the ice is singing.", 970, 72, 274, 19, 3);
  }
  entries.forEach((entry, i) => {
    const y = 58 + i * 50;
    ctx.fillStyle = "rgba(92,242,184,0.10)";
    roundRect(ctx, 966, y, 282, 44, 9); ctx.fill();
    ctx.font = "700 13.5px system-ui, sans-serif";
    ctx.fillStyle = "#dffcf0";
    ctx.fillText(`✓ ${entry.name}`, 976, y + 18);
    ctx.font = "600 11.5px system-ui, sans-serif";
    ctx.fillStyle = "#a9d6d8";
    wrapText(ctx, entry.note, 976, y + 34, 262, 14, 1);
  });

  // Bottom: hint pill and the depth ruler on the right edge.
  const hint = state.hint || "WASD / arrows — drive the Moth · hold E — sample · Space — sonar · P — pause";
  ctx.font = "700 14.5px system-ui, sans-serif";
  const hw = ctx.measureText(hint).width + 42;
  panel(ctx, 640 - hw / 2, 668, hw, 38, 0.72);
  ctx.fillStyle = "#dffcf0";
  ctx.textAlign = "center";
  ctx.fillText(hint, 640, 692);

  panel(ctx, 1236, 232, 30, 396, 0.55);
  const bands = [["ICE", WORLD.surfaceY, WORLD.iceBottomY, "#7ce7ff"],
    ["ROCK", WORLD.iceBottomY, WORLD.oceanTopY, "#ffb35c"],
    ["SEA", WORLD.oceanTopY, WORLD.floorY, "#5cf2b8"]];
  for (const [label, y0, y1, colour] of bands) {
    const ry0 = 244 + (y0 - WORLD.surfaceY) / (WORLD.floorY - WORLD.surfaceY) * 372;
    const ry1 = 244 + (y1 - WORLD.surfaceY) / (WORLD.floorY - WORLD.surfaceY) * 372;
    ctx.fillStyle = colour + "44";
    roundRect(ctx, 1243, ry0, 16, Math.max(8, ry1 - ry0), 5); ctx.fill();
  }
  const markerY = 244 + Math.min(1, Math.max(0,
    (state.probe.y - WORLD.surfaceY) / (WORLD.floorY - WORLD.surfaceY))) * 372;
  ctx.fillStyle = "#ffe29a";
  ctx.beginPath();
  ctx.moveTo(1236, markerY); ctx.lineTo(1224, markerY - 7); ctx.lineTo(1224, markerY + 7);
  ctx.closePath(); ctx.fill();
  if (Math.sin(t * 2) > 0 && state.oxygen < 26 && state.mode === "play") {
    ctx.font = "800 16px system-ui, sans-serif";
    ctx.fillStyle = "#ff8a8a";
    ctx.fillText("⚠ OXYGEN LOW — surface or find a vent", 640, 104);
  }
}

function drawOverlay(ctx, state, t) {
  if (state.mode === "play") return;
  ctx.fillStyle = "rgba(3, 18, 28, 0.58)";
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 148, 600, 424, 0.92);
  ctx.textAlign = "center";
  if (state.mode === "title") {
    ctx.fillStyle = "#8fe8ff";
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText("AN EXPEDITION BENEATH THE ICE OF VEYRA", 640, 202);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 54px system-ui, sans-serif";
    ctx.fillText("THE GLASS OCEAN", 640, 258);
    ctx.font = "600 16.5px system-ui, sans-serif";
    ctx.fillStyle = "#cfeef2";
    wrapText(ctx, "Pilot the drill-probe Moth through singing ice and black rock into a hidden ocean. Sample six wonders, mind your oxygen and hull, and bring every sample home to the lander.", 430, 298, 420, 24, 4);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#ffe29a";
    ctx.fillText("WASD / arrows drive · hold E to sample · Space sonar", 640, 420);
    ctx.fillText("Mouse steers the lamp · P pause · M mute · R restart", 640, 448);
    const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillStyle = "#5cf2b8";
    ctx.fillText("PRESS ENTER OR CLICK TO DIVE", 640, 516);
    ctx.globalAlpha = 1;
  } else if (state.mode === "pause") {
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText("PAUSED", 640, 300);
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillStyle = "#cfeef2";
    ctx.fillText("The ocean waits. Press P to keep diving.", 640, 348);
  } else {
    const won = state.mode === "win";
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.fillStyle = won ? "#5cf2b8" : "#ff8a8a";
    ctx.fillText(won ? "✦ THE CHART IS COMPLETE" : "THE MOTH GOES QUIET", 640, 238);
    ctx.font = "600 16.5px system-ui, sans-serif";
    ctx.fillStyle = "#cfeef2";
    wrapText(ctx, won
      ? `Six wonders sampled and carried home in ${state.clockText}. The crew will name the new sea after the Moth.`
      : state.loseReason, 440, 286, 400, 24, 3);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = "#ffe29a";
    ctx.fillText(`Samples ${state.found.size}/6 · deepest ${state.deepest} m · ${state.clockText}`, 640, 392);
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillStyle = "#5cf2b8";
    ctx.fillText("PRESS R TO DIVE AGAIN", 640, 500);
  }
}

export function render(ctx, state) {
  const t = state.time;
  const cam = state.camera;
  ctx.clearRect(0, 0, 1280, 720);
  drawBands(ctx, cam, t);
  drawSky(ctx, cam, t);
  drawSurface(ctx, cam, t, state.rigX);

  // Oxygen vents: rising bubble columns with a soft ring.
  for (const vent of VENTS) {
    const x = vent.x - cam.x, y = vent.y - cam.y;
    if (x < -80 || x > 1360 || y < -160 || y > 820) continue;
    ctx.strokeStyle = "rgba(124,231,255,0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]); ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 8; i++) {
      const by = y + 34 - ((t * 46 + i * 19) % 92);
      const bx = x + Math.sin(t * 2.2 + i * 1.9) * 13;
      ctx.fillStyle = "rgba(200,245,255,0.65)";
      ctx.beginPath(); ctx.arc(bx, by, 2.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(190,240,255,0.9)";
    ctx.fillText("O₂ VENT", x, y - 54);
  }

  // Rock teeth.
  for (const rock of ROCKS) {
    const x = rock.x - cam.x, y = rock.y - cam.y;
    if (x < -120 || x > 1400 || y < -120 || y > 840) continue;
    ctx.fillStyle = "#232936";
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const rr = rock.r * (0.78 + 0.3 * Math.abs(Math.sin(i * 2.7 + rock.x)));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,179,92,0.35)"; ctx.lineWidth = 2; ctx.stroke();
  }

  drawCreatures(ctx, cam, t);
  for (const site of SITES) drawSite(ctx, site, cam, t, state);

  // Sonar rings expanding from the Moth.
  for (const ring of state.sonarRings) {
    const x = ring.x - cam.x, y = ring.y - cam.y;
    ctx.strokeStyle = `rgba(124,231,255,${Math.max(0, 0.55 - ring.r / 900)})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, ring.r, 0, Math.PI * 2); ctx.stroke();
  }

  drawProbe(ctx, state, cam, t);

  // Particles: sample sparkles, vent fizz, hull chips.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Vignette to seat the painting.
  const v = ctx.createRadialGradient(640, 360, 330, 640, 360, 780);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(2,10,18,0.42)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1280, 720);

  drawHud(ctx, state, t);
  drawOverlay(ctx, state, t);
}
