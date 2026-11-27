// ----- Live railway network -----
// A CBTC-style control-panel view: two straight parallel lines (UP and DN)
// with a crossover shown in the middle, and four trains moving left-to-right.
// Each train follows a moving-block movement authority: the system keeps a
// safety distance to the train ahead on its own track and brakes smoothly to
// hold it. Scrolling boosts speed. Classic script, no dependencies.
(function () {
  const canvas = document.getElementById("netCanvas");
  if (!canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const bg = document.createElement("canvas");
  const bgCtx = bg.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hudTrains = document.getElementById("hudTrains");
  const hudBoost = document.getElementById("boost");

  // ---------- world ----------
  const W = 1200, H = 560, TAU = Math.PI * 2;
  const TRACK_X0 = 80, TRACK_X1 = 1120, TRACK_LEN = TRACK_X1 - TRACK_X0;
  const Y_UP = 190, Y_DN = 380;
  const CAR = 70, LOCO = 82, GAP = 6, WIRE = 14;
  const N_BLOCKS = 10;
  const BLOCK_LEN = TRACK_LEN / N_BLOCKS;
  const SW_X = 500, SW_X_OUT = 700;
  const CONTAINER = ["#ffb547", "#4cc9f0", "#3ddc97", "#e6edf7", "#c792ea"];

  // CBTC envelope
  const V_MAX = 110;
  const ACCEL = 55;
  const DECEL = 70;
  const SAFETY = 36;
  const APPROACH = 1.25;

  let dpr = 1, scale = 1, offX = 0, offY = 0;

  // ---------- trains ----------
  // pos is the WORLD X of the FRONT of the leading loco, in [TRACK_X0, TRACK_X1]
  const TRAINS = [
    { id: "501", track: "up", color: "#2b7de9", lead: "elec",   cars: ["pass", "pass", "pass"],                             pos: 300, v: V_MAX, seed: 0 },
    { id: "502", track: "up", color: "#4cc9f0", lead: "elec",   cars: ["pass", "pass"],                                    pos: 820, v: V_MAX, seed: 1 },
    { id: "173", track: "dn", color: "#ffb547", lead: "elec",   cars: ["pass", "pass", "pass"],                            pos: 420, v: V_MAX, seed: 2 },
    { id: "174", track: "dn", color: "#ff5470", lead: "diesel", cars: ["freight", "freight", "freight", "freight"],        pos: 980, v: V_MAX, seed: 3 },
  ];
  TRAINS.forEach((t) => {
    t.length = LOCO + t.cars.length * (CAR + GAP) + GAP;
    t.state = "cruise";
    t.MA = TRACK_LEN;
  });
  if (hudTrains) hudTrains.textContent = String(TRAINS.length);

  // ---------- helpers ----------
  function wrapPos(x) {
    let r = (x - TRACK_X0) % TRACK_LEN;
    if (r < 0) r += TRACK_LEN;
    return TRACK_X0 + r;
  }
  function fwdDist(a, b) {
    let d = b - a;
    if (d < 0) d += TRACK_LEN;
    return d;
  }
  function rearPos(t) { return wrapPos(t.pos - t.length); }
  function underTrain(t, x) {
    const f = t.pos, r = rearPos(t);
    if (f >= r) return x >= r && x <= f;
    return x >= r || x <= f;
  }
  function trackY(id) { return id === "up" ? Y_UP : Y_DN; }

  // ---------- CBTC: movement authority ----------
  function updateCBTC(dt) {
    TRAINS.forEach((me) => {
      let minGap = TRACK_LEN;
      for (const o of TRAINS) {
        if (o === me || o.track !== me.track) continue;
        const g = fwdDist(me.pos, rearPos(o));
        if (g < minGap) minGap = g;
      }
      me.MA = Math.max(0, minGap - SAFETY);
    });

    TRAINS.forEach((t) => {
      const brakeDist = (t.v * t.v) / (2 * DECEL);
      if (t.MA <= brakeDist * APPROACH + 2) {
        t.v = Math.max(0, t.v - DECEL * dt);
        t.state = "braking";
      } else {
        t.v = Math.min(V_MAX, t.v + ACCEL * dt);
        t.state = "cruise";
      }
    });

    TRAINS.forEach((t) => {
      const step = t.v * dt;
      if (step > t.MA) t.v = 0;
      t.pos = wrapPos(t.pos + Math.min(step, t.MA));
    });
  }

  // ---------- drawing: background ----------
  function drawTrackLine(c, y) {
    c.strokeStyle = "#0c1424"; c.lineWidth = 26;
    c.beginPath(); c.moveTo(TRACK_X0, y); c.lineTo(TRACK_X1, y); c.stroke();
    c.strokeStyle = "#4a3b2a"; c.lineWidth = 4; c.beginPath();
    for (let x = TRACK_X0; x <= TRACK_X1; x += 10) { c.moveTo(x, y - 14); c.lineTo(x, y + 14); }
    c.stroke();
    c.strokeStyle = "#b8c4d6"; c.lineWidth = 1.8; c.beginPath();
    c.moveTo(TRACK_X0, y - 6); c.lineTo(TRACK_X1, y - 6);
    c.moveTo(TRACK_X0, y + 6); c.lineTo(TRACK_X1, y + 6); c.stroke();
  }
  function drawWire(c, y) {
    c.strokeStyle = "rgba(76,201,240,0.35)"; c.lineWidth = 1; c.setLineDash([6, 4]);
    c.beginPath(); c.moveTo(TRACK_X0, y - WIRE); c.lineTo(TRACK_X1, y - WIRE); c.stroke();
    c.setLineDash([]); c.fillStyle = "#3a4a6b";
    for (let x = TRACK_X0 + 40; x < TRACK_X1; x += 90) {
      c.beginPath(); c.arc(x, y - WIRE, 2.2, 0, TAU); c.fill();
    }
  }
  function drawBlocks(c, y) {
    c.strokeStyle = "rgba(76,201,240,0.18)"; c.lineWidth = 1; c.setLineDash([2, 3]);
    c.beginPath();
    for (let i = 1; i < N_BLOCKS; i++) {
      const x = TRACK_X0 + i * BLOCK_LEN;
      c.moveTo(x, y - 22); c.lineTo(x, y + 22);
    }
    c.stroke(); c.setLineDash([]);
  }
  function drawCrossover(c) {
    c.strokeStyle = "#0c1424"; c.lineWidth = 18;
    c.beginPath();
    c.moveTo(SW_X, Y_UP + 6); c.lineTo(SW_X_OUT, Y_DN - 6);
    c.moveTo(SW_X, Y_DN - 6); c.lineTo(SW_X_OUT, Y_UP + 6);
    c.stroke();
    c.strokeStyle = "#8b9bb4"; c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(SW_X, Y_UP + 6); c.lineTo(SW_X_OUT, Y_DN - 6);
    c.moveTo(SW_X, Y_DN - 6); c.lineTo(SW_X_OUT, Y_UP + 6);
    c.stroke();
  }

  function buildBackground() {
    const c = bgCtx;
    c.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    c.clearRect(0, 0, W, H);

    c.strokeStyle = "rgba(76,201,240,0.06)"; c.lineWidth = 1; c.beginPath();
    for (let x = 0; x <= W; x += 60) { c.moveTo(x, 0); c.lineTo(x, H); }
    for (let y = 0; y <= H; y += 56) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();

    drawTrackLine(c, Y_UP);
    drawTrackLine(c, Y_DN);
    drawCrossover(c);
    drawWire(c, Y_UP);
    drawWire(c, Y_DN);
    drawBlocks(c, Y_UP);
    drawBlocks(c, Y_DN);

    c.fillStyle = "#8b9bb4";
    c.font = "600 11px JetBrains Mono, Consolas, monospace";
    c.textAlign = "left";
    c.fillText("◀ MIC STATION", TRACK_X0 - 10, 40);
    c.textAlign = "right";
    c.fillText("CARLINGTON HEIGHTS ▶", TRACK_X1 + 6, H - 24);
    c.fillStyle = "#4cc9f0"; c.textAlign = "left";
    c.fillText("UP LINE  ▶", TRACK_X0, Y_UP - 36);
    c.fillText("DN LINE  ▶", TRACK_X0, Y_DN - 36);
    c.fillStyle = "#8b9bb4"; c.textAlign = "center";
    c.fillText("CROSSOVER", (SW_X + SW_X_OUT) / 2, (Y_UP + Y_DN) / 2 + 4);
  }

  // ---------- drawing: dynamic overlays ----------
  function drawAuthority(c) {
    TRAINS.forEach((t) => {
      const y = trackY(t.track);
      const end = wrapPos(t.pos + t.MA);
      const color = t.state === "braking" ? "rgba(255,84,112,0.75)" : "rgba(61,220,151,0.75)";
      c.lineWidth = 3; c.strokeStyle = color; c.beginPath();
      if (end >= t.pos) {
        c.moveTo(t.pos, y); c.lineTo(end, y);
      } else {
        c.moveTo(t.pos, y); c.lineTo(TRACK_X1, y);
        c.moveTo(TRACK_X0, y); c.lineTo(end, y);
      }
      c.stroke();
      c.fillStyle = color;
      c.beginPath(); c.arc(end, y, 3, 0, TAU); c.fill();
    });
  }

  function drawSignals(c) {
    [{ id: "up", y: Y_UP }, { id: "dn", y: Y_DN }].forEach(({ id, y }) => {
      for (let i = 0; i < N_BLOCKS; i++) {
        const sigX = TRACK_X0 + i * BLOCK_LEN + 18;
        const sigY = y - 30;
        const bStart = TRACK_X0 + i * BLOCK_LEN;
        const bEnd = bStart + BLOCK_LEN;
        const nbStart = TRACK_X0 + ((i + 1) % N_BLOCKS) * BLOCK_LEN;
        const nbEnd = nbStart + BLOCK_LEN;
        let curr = false, next = false;
        for (const tr of TRAINS) {
          if (tr.track !== id) continue;
          for (let x = bStart; x <= bEnd && !curr; x += 10) if (underTrain(tr, x)) curr = true;
          for (let x = nbStart; x <= nbEnd && !next; x += 10) if (underTrain(tr, wrapPos(x))) next = true;
        }
        const state = curr ? "red" : next ? "yellow" : "green";
        c.strokeStyle = "#3a4a6b"; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(sigX, y - 14); c.lineTo(sigX, sigY); c.stroke();
        c.fillStyle = state === "red" ? "#ff5470" : "#1d2740";
        c.beginPath(); c.arc(sigX - 4, sigY, 2.2, 0, TAU); c.fill();
        c.fillStyle = state === "yellow" ? "#ffb547" : "#1d2740";
        c.beginPath(); c.arc(sigX, sigY, 2.2, 0, TAU); c.fill();
        c.fillStyle = state === "green" ? "#3ddc97" : "#1d2740";
        c.beginPath(); c.arc(sigX + 4, sigY, 2.2, 0, TAU); c.fill();
      }
    });
  }

  // ---------- drawing: rolling stock ----------
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function wheelsets(c, xs) {
    c.fillStyle = "#0a0f1c"; c.strokeStyle = "#8b9bb4"; c.lineWidth = 0.6;
    xs.forEach((x) => { c.fillRect(x - 2, -14.5, 4, 29); c.strokeRect(x - 2, -14.5, 4, 29); });
  }
  function bodyPassenger(c, color, t, seed) {
    const h = CAR / 2;
    rr(c, -h, -12, CAR, 24, 5);
    c.fillStyle = color; c.fill();
    c.fillStyle = "rgba(255,255,255,0.14)"; c.fillRect(-h + 3, -9, CAR - 6, 3);
    c.fillStyle = "#ffb547"; c.fillRect(-h + 2, -1.2, CAR - 4, 2.4);
    for (let k = 0; k < 6; k++) {
      const x = -h + 6 + k * 11;
      const lit = (seed + k + Math.floor(t * 0.7)) % 3 === 0;
      c.fillStyle = k === 2 ? "#1d2740" : lit ? "#ffd98a" : "#0a1222";
      c.fillRect(x, -10.5, 7, 3); c.fillRect(x, 7.5, 7, 3);
    }
    wheelsets(c, [-h + 12, h - 12]);
  }
  function bodyFreight(c, color) {
    const h = CAR / 2;
    rr(c, -h, -12, CAR, 24, 3);
    c.fillStyle = "#3a2e22"; c.fill();
    rr(c, -h + 3, -9, CAR - 6, 18, 2);
    c.fillStyle = color; c.fill();
    c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 1; c.beginPath();
    for (let x = -h + 11; x < h - 6; x += 10) { c.moveTo(x, -9); c.lineTo(x, 9); }
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.2)"; c.fillRect(-h + 4, -8, CAR - 8, 2);
    wheelsets(c, [-h + 12, h - 12]);
  }
  function bodyLoco(c, kind, color) {
    c.beginPath();
    c.moveTo(-42, -13); c.lineTo(30, -13); c.lineTo(44, -8);
    c.lineTo(44, 8); c.lineTo(30, 13); c.lineTo(-42, 13); c.closePath();
    c.fillStyle = color; c.fill();
    c.fillStyle = "rgba(255,255,255,0.14)"; c.fillRect(-40, -9, 70, 3);
    c.fillStyle = "rgba(255,255,255,0.55)"; c.fillRect(-42, -1, 70, 2);
    c.beginPath();
    c.moveTo(31, -10); c.lineTo(39, -6.5); c.lineTo(39, 6.5); c.lineTo(31, 10); c.closePath();
    c.fillStyle = "#0a1222"; c.fill();
    c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(32, -8, 2, 3);
    if (kind === "elec") {
      c.fillStyle = "#3a4a6b"; c.fillRect(-14, -3, 8, 6);
      c.strokeStyle = "#b8c4d6"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-10, 0); c.lineTo(-10, WIRE); c.stroke();
      c.fillStyle = "#ffb547"; c.beginPath(); c.arc(-10, WIRE, 1.8, 0, TAU); c.fill();
    } else if (kind === "diesel") {
      c.fillStyle = "#0a1222"; c.fillRect(39, -5, 4, 10);
      c.strokeStyle = "rgba(255,255,255,0.2)"; c.lineWidth = 0.6; c.beginPath();
      for (let y = -3; y <= 5; y += 2) { c.moveTo(39, y); c.lineTo(43, y); }
      c.stroke();
    }
    c.fillStyle = "#0a1222"; c.fillRect(-30, -11, 8, 3); c.fillRect(-30, 8, 8, 3);
    c.fillStyle = "#fff3c4";
    c.beginPath(); c.arc(44, -4.5, 1.8, 0, TAU); c.fill();
    c.beginPath(); c.arc(44, 4.5, 1.8, 0, TAU); c.fill();
    c.fillStyle = "#ff5470";
    c.beginPath(); c.arc(-42, -7, 1.5, 0, TAU); c.fill();
    c.beginPath(); c.arc(-42, 7, 1.5, 0, TAU); c.fill();
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.font = "bold 5px JetBrains Mono, Consolas, monospace";
    c.textAlign = "left"; c.fillText("ITV", -20, 2);
    wheelsets(c, [-26, 26]);
    const g = c.createLinearGradient(46, 0, 200, 0);
    g.addColorStop(0, "rgba(255,243,196,0.4)");
    g.addColorStop(1, "rgba(255,243,196,0)");
    c.fillStyle = g; c.beginPath();
    c.moveTo(46, -6); c.lineTo(200, -22); c.lineTo(200, 22); c.lineTo(46, 6); c.closePath(); c.fill();
  }

  function drawTrain(c, tr, t) {
    const kinds = [tr.lead].concat(tr.cars);
    const cars = [];
    let frontX = tr.pos;
    for (let i = 0; i < kinds.length; i++) {
      const L = i === 0 ? LOCO : CAR;
      cars.push({ kind: kinds[i], L, x: wrapPos(frontX - L / 2), idx: i });
      frontX -= L + GAP;
    }
    const y = trackY(tr.track);
    cars.forEach((car) => {
      c.save();
      c.translate(car.x + 2.5, y + 3.5);
      c.fillStyle = "rgba(0,0,0,0.35)";
      c.fillRect(-car.L / 2, -12, car.L, 24);
      c.restore();
    });
    c.strokeStyle = "#2a3550"; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < cars.length - 1; i++) {
      const a = cars[i], b = cars[i + 1];
      if (Math.abs(a.x - b.x) > 200) continue;
      c.moveTo(a.x - a.L / 2, y);
      c.lineTo(b.x + b.L / 2, y);
    }
    c.stroke();
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      c.save();
      c.translate(car.x, y);
      if (car.kind === "pass") bodyPassenger(c, tr.color, t, tr.seed + car.idx);
      else if (car.kind === "freight") bodyFreight(c, CONTAINER[car.idx % CONTAINER.length]);
      else bodyLoco(c, car.kind, tr.color);
      c.restore();
    }
    const head = cars[0];
    c.fillStyle = "rgba(255,217,138,0.95)";
    c.font = "bold 10px JetBrains Mono, Consolas, monospace";
    c.textAlign = "center";
    c.fillText(tr.id, head.x, y + 30);
  }

  // ---------- frame ----------
  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    drawAuthority(ctx);
    drawSignals(ctx);
    TRAINS.forEach((tr) => drawTrain(ctx, tr, t));
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    scale = Math.min(rect.width / W, rect.height / H);
    offX = (rect.width - W * scale) / 2;
    offY = (rect.height - H * scale) / 2;
    bg.width = canvas.width; bg.height = canvas.height;
    buildBackground();
    render(0);
  }

  let energy = 0, lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const dy = Math.abs(window.scrollY - lastY);
    lastY = window.scrollY;
    energy = Math.min(2.5, energy + dy * 0.02);
  }, { passive: true });

  let visible = true, last = performance.now(), tick = 0;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }).observe(canvas);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (visible) {
      energy *= Math.exp(-dt * 2.5);
      const mul = 1 + energy;
      updateCBTC(dt * mul);
      render(now / 1000);
      if (hudBoost && ++tick % 10 === 0) hudBoost.textContent = "SCROLL BOOST ×" + mul.toFixed(2);
    }
    requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener("resize", resize);
  if (!reduce) requestAnimationFrame(loop);
})();
