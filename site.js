/* The playable stretches of the page: real pieces of fifteen levels with the physics of the game.
   The numbers of the hero are those of scripts/main.gd (update_player, move_body), the blocks those of the level scenes.
   On the page he runs by himself and has one button: jump. Nobody loses here: he falls into a pit, a bubble brings him back.
   The game on the page (quest.js) is made of the same: it says anew what coins, enemies, pits and blocks do. */
const TS = 16, HW = 12, HH = 14, RUN = 2, LAST = 22;      // LAST: the columns of the end of every world: gate and castle
const ONEWAY = "-c", SOLID = "#JBKMIGA^kt<>[]1~" + ONEWAY;
/* how an enemy moves, by the second half of its name (spring/bee); who is not here walks */
const MOVES = { bat: "fly", bee: "fly", vulture: "fly", owl: "fly", wisp: "fly", ufo: "fly", eye: "fly", jelly: "fly", ghost: "fly", frog: "hop", imp: "hop", fish: "leap", rockling: "stand", snowman: "stand", mage: "stand", cactus: "stand", turret: "stand" };

class Run {
  constructor(maps, foeInfo) { this.maps = maps; this.info = foeInfo; this.coins = 0; this.lit = new Set(); this.quiet = false; this.load(0); }

  load(i) {
    const m = this.m = this.maps[i];
    this.world = i; this.t = 0; this.state = "run"; this.st = 0; this.fx = []; this.got = 0; this.from = null;
    this.castle = m.castle; this.cut = m.w - LAST; this.gap = 0;      // gap: columns of plain ground put in before the end of the world (a fight goes on there)
    this.moon = m.l === "14-1";
    this.gold = m.c.map(c => ({ x: c[0], y: c[1], got: 0 }));
    this.boxes = m.q.map(q => ({ x: q[0], y: q[1], hit: 0 }));
    this.foes = m.f.map(f => { const [name, row] = this.info[f[0]], n = name.split("/")[1]; return { k: row === undefined ? f[0] : row, x: f[1], y: f[2], w: f[3], h: f[4], vx: f[5], y0: f[2], vy: 0, on: false, dead: 0, ph: (f[1] * 7) % 97, b: MOVES[n] || "walk", spiky: n === "spiky" || n === "cactus" }; });
    this.s = { x: 34, y: 0, vx: RUN, vy: 0, og: true, jmp: false, jk: false, coy: 0, buf: 0, gh: .13, gf: .45, rb: -1, inv: 0, safeX: 34, safeY: 0, still: 0, wall: false };
    // the lowest free floor of the first columns: he starts on the ground, not on a shelf
    let r = 14; while (r > 0 && !(this.solid(2, r) && !this.solid(2, r - 1) && !this.solid(2, r - 2))) r--;
    this.s.y = this.s.safeY = r * TS - HH;
    this.hold = 0;
  }

  tile(x, y) { if (y < 0 || y > 14) return " "; if (x < 0) return "#"; const c = this.m.r[y][x]; return c === undefined ? " " : c; }
  solid(x, y) { return SOLID.includes(this.tile(x, y)); }
  wallAt(x, y) { const c = this.tile(x, y); return SOLID.includes(c) && !ONEWAY.includes(c); }
  under() { const s = this.s, y = Math.floor((s.y + HH + 1) / TS); let c = this.tile(Math.floor((s.x + 6) / TS), y); if (c !== " ") return c; c = this.tile(Math.floor(s.x / TS), y); return c !== " " ? c : this.tile(Math.floor((s.x + HW - .01) / TS), y); }
  arch(r, px) { const q = Math.max(0, Math.min((px - r[0]) / 8, r[3].length - 1.001)), i = Math.floor(q); return r[3][i] + (r[3][i + 1] - r[3][i]) * (q - i); }
  add(o) { if (!this.quiet) this.fx.push(o); }
  puff(n) { for (let i = 0; i < n; i++) this.add({ k: "dust", x: this.s.x + 6, y: this.s.y + HH, t: 0, n: 18, i }); }

  /* one step of the game (60 a second); jump: is the button down; ev: what happened */
  step(jump, ev) {
    this.t++; this.st++;
    if (this.fx.length) { for (const f of this.fx) f.t++; this.fx = this.fx.filter(f => f.t < f.n); }
    this.moveFoes();
    const s = this.s, m = this.m;
    if (s.inv > 0) s.inv--;
    if (this.state === "bubble") {
      const k = Math.min(1, this.st / this.from.n), e = k * k * (3 - 2 * k);
      s.x = this.from.x + (s.safeX - this.from.x) * e; s.y = this.from.y + (s.safeY - 26 - this.from.y) * e - Math.sin(k * Math.PI) * 30;
      if (k >= 1) { this.state = "run"; this.st = 0; s.vy = 0; s.vx = this.brave ? 1.7 : 0; s.inv = 70; s.og = false; s.still = 0; s.rb = -1; s.jmp = false; this.add({ k: "burst", x: s.x + 6, y: s.y + 7, t: 0, n: 14 }); ev("back"); }
      return;
    }
    if (this.state === "door") { if (this.st === 10) ev("lit"); if (this.st === (this.brave ? 108 : 130)) ev("next"); return; }
    const hit = jump && !s.jk; s.jk = jump;
    const un = s.og ? this.under() : " ";
    const mv = un === "M" ? .9 : RUN, acc = un === "I" ? .035 : .065;
    if (s.vx < mv) s.vx = Math.min(mv, s.vx + acc); else if (s.og) s.vx = Math.max(mv, s.vx - .03);
    if (hit) s.buf = 7; else if (s.buf > 0) s.buf--;
    if (s.og) s.coy = 6; else if (s.coy > 0) s.coy--;
    if (s.buf > 0 && (s.og || s.coy > 0) && s.vy >= -.5 && !s.jmp) {
      s.buf = s.coy = 0; s.vy = un === "M" ? -4 : s.vx > 1.1 ? -4.5 : -4.25;
      s.gh = .13; s.gf = .45; s.og = false; s.jmp = true; s.rb = -1; ev("jump"); this.puff(3);
    }
    if (s.vy >= 0) s.jmp = false;
    let g = s.vy < 0 && jump && s.jmp ? s.gh : s.gf; if (this.moon) g *= .62;
    s.vy = Math.min(4.5, s.vy + g);
    const pb = s.y + HH, wasOg = s.og, fall = s.vy;
    // sideways
    s.x += s.vx; s.wall = false;
    const y0 = Math.floor(s.y / TS), y1 = Math.floor((s.y + HH - .01) / TS), tx = Math.floor((s.x + HW - .01) / TS);
    for (let y = y0; y <= y1; y++) if (this.wallAt(tx, y)) {
      // the end of a bridge or a rainbow a little under the edge of the ground: one small step up
      if (wasOg && y === y1 && s.y + HH - y * TS < 9 && !this.wallAt(tx, y - 1)) { s.y = y * TS - HH; s.vy = 0; break; }
      s.x = tx * TS - HW; s.vx = 0; s.wall = true; break;
    }
    // up and down
    s.y += s.vy; s.og = false;
    const x0 = Math.floor(s.x / TS), x1 = Math.floor((s.x + HW - .01) / TS);
    if (s.vy > 0) {
      const ty = Math.floor((s.y + HH - .01) / TS);
      for (let x = x0; x <= x1; x++) if (this.solid(x, ty) && (!ONEWAY.includes(this.tile(x, ty)) || pb <= ty * TS + .5)) { s.y = ty * TS - HH; s.vy = 0; s.og = true; break; }
    } else if (s.vy < 0) {
      const ty = Math.floor(s.y / TS); let hx = -1, best = 99;
      for (let x = x0; x <= x1; x++) if (this.wallAt(x, ty)) { const d = Math.abs(x * TS + 8 - s.x - 6); if (d < best) { best = d; hx = x; } }
      if (hx >= 0) {
        // a corner only brushed: he slips past it
        if (x0 !== x1 && !this.wallAt(hx === x0 ? x1 : x0, ty) && best >= 9) s.x = hx === x0 ? (hx + 1) * TS : hx * TS - HW;
        else { s.y = (ty + 1) * TS; s.vy = 0; const b = this.boxes.find(q => q.x === hx && q.y === ty && !q.hit); if (b) { b.hit = this.t; this.open(b, ev); } }
      }
    }
    if (s.og) {
      const u = this.under();
      if (u === "c" || u === "J") { s.vy = jump ? -6.4 : -5.2; s.gh = .16; s.gf = .25; s.jmp = true; s.og = false; ev("cap"); this.puff(5); }
      else if (u === "[") s.x -= .9; else if (u === "]") s.x += .9;
    }
    // rainbows and rope bridges
    for (let i = 0; i < m.rb.length; i++) {
      const r = m.rb[i], c = s.x + 6, ed = r[2] ? 1 : 3;
      if (s.vy < 0 || c < r[0] + ed || c > r[1] - ed) { if (s.rb === i) s.rb = -1; continue; }
      const top = this.arch(r, c), bo = s.y + HH, was = s.rb === i, near = r[2] ? 8 : 5;
      if (bo >= top - (was ? near : 1) && pb <= top + (was ? near : 3.5 + Math.abs(s.vx) * 1.6)) { s.y = top - HH; s.vy = 0; s.og = true; s.rb = i; } else if (was) s.rb = -1;
    }
    if (s.og && !wasOg && fall > 2.5) { this.puff(4); ev("land"); }
    // bubbles and geysers
    for (let x = Math.floor(s.x / TS); x <= Math.floor((s.x + HW - .01) / TS); x++) for (let y = Math.max(0, Math.floor(s.y / TS)); y < 15 && y < Math.floor((s.y + HH) / TS) + 8; y++) {
      const c = this.tile(x, y);
      if (c === "A" && s.y + HH > (y - 6) * TS) { s.vy = Math.max(s.vy - .75, -3.2); s.og = false; s.jmp = true; break; }
      if (c === "G" && this.geyser(x) && s.y + HH > y * TS - 46) { s.vy = -6.6; s.og = false; s.jmp = true; s.gh = .16; s.gf = .3; ev("cap"); break; }
      if (SOLID.includes(c)) break;
    }
    // a place to come back to: firm ground with ground ahead
    if (s.og && s.rb < 0 && !s.wall && !this.pitAhead(1)) { s.safeX = s.x; s.safeY = s.y; }
    // coins
    for (const c of this.gold) if (!c.got && s.x < c.x + 13 && s.x + HW > c.x - 3 && s.y < c.y + 15 && s.y + HH > c.y - 1) { c.got = 1; this.coin(c.x + 4, c.y + 7, "spark", ev); }
    // enemies
    for (const f of this.foes) {
      if (f.dead || (s.inv > 0 && !this.brave) || s.x + HW < f.x + 1 || s.x > f.x + f.w - 1 || s.y + HH < f.y + 2 || s.y > f.y + f.h) continue;
      if (s.vy > 0 && s.y + HH < f.y + f.h * .75 && !f.spiky) this.beat(f, jump, ev); else if (s.inv <= 0) this.hurt(ev, f);
    }
    // liquid or a pit; a wall he cannot climb any more: the bubble helps him over it
    const ly = Math.floor((s.y + 10) / TS);
    s.still = s.wall || Math.abs(s.vx) < .2 ? s.still + 1 : 0;
    if (s.y > 236 || this.tile(Math.floor((s.x + 6) / TS), ly) === "L") {
      if (s.y <= 236) this.add({ k: "splash", x: s.x + 6, y: ly * TS + 4, t: 0, n: 26 });
      this.fell(ev);
    } else if (s.still > (this.brave ? 70 : 100) && this.overWall()) { this.bubble(70); ev("lift"); }
    else if (s.x >= (this.castle + 2) * TS + 2) { this.state = "door"; this.st = 0; ev("door"); }
  }

  open(b, ev) { this.coin(b.x * TS + 4, b.y * TS - 12, "pop", ev); }
  bounce(jump) { const s = this.s; s.vy = jump ? -5 : -3.6; s.gh = .13; s.gf = .45; s.jmp = true; s.og = false; }
  beat(f, jump, ev) { f.dead = 1; this.bounce(jump); this.coin(f.x + 2, f.y - 8, "pop", ev); ev("stomp"); }
  knock() { const s = this.s; s.inv = 90; s.vy = -3; s.vx = -.6; s.og = false; s.jmp = false; s.rb = -1; }
  hurt(ev) { const s = this.s, n = Math.min(3, this.coins); this.knock(); this.coins -= n; for (let i = 0; i < n; i++) this.add({ k: "lost", x: s.x + 4, y: s.y, t: 0, n: 40, i }); ev("hurt"); }
  fell(ev) { this.bubble(46); ev("fall"); }
  coin(x, y, k, ev) { this.coins++; this.got++; this.add({ k, x, y, t: 0, n: k === "pop" ? 34 : 16 }); ev("coin"); }
  bubble(n) { const s = this.s; this.state = "bubble"; this.st = 0; this.from = { x: s.x, y: Math.min(s.y, 226), n }; }
  overWall() {
    const s = this.s, x0 = Math.floor((s.x + HW + 2) / TS);
    for (let x = x0; x < x0 + 9; x++) for (let r = 2; r < 15; r++) if (this.solid(x, r)) {
      if (!this.wallAt(x, r - 1) && !this.wallAt(x + 1, r - 1) && this.solid(x + 1, r) && this.tile(x, r - 1) !== "L") { s.safeX = x * TS + 4; s.safeY = r * TS - HH; return true; } break; }
    return false;
  }
  geyser(x) { return (this.t + x * 31) % 200 >= 140; }
  floorAt(x, y) { for (let r = Math.max(0, y); r < 15; r++) { const c = this.tile(x, r); if (c === "L") return false; if (SOLID.includes(c)) return true; } return false; }
  pitAhead(n) { const s = this.s, x = Math.floor((s.x + HW - 2) / TS), y = Math.floor((s.y + HH + 1) / TS); for (let i = 1; i <= n; i++) if (!this.floorAt(x + i, y)) return true; return false; }

  /* he plays by himself while nobody touches the button and the written run (m.run) is over */
  pilot() {
    const s = this.s;
    if (this.state !== "run") return false;
    if (this.hold > 0) { this.hold--; return true; }
    if (!s.og) return false;
    const fx = Math.floor((s.x + HW + 14) / TS), fy = Math.floor((s.y + HH - 2) / TS);
    let h = 0; while (h < 6 && this.wallAt(fx, fy - h)) h++;
    if (s.rb >= 0) h = 0;
    if (h > 0) { this.hold = h > 2 ? 34 : h > 1 ? 20 : 10; return true; }
    // over a pit: from its edge; the next floor may stand higher
    const ex = Math.floor((s.x + HW + 5) / TS), by = Math.floor((s.y + HH + 1) / TS);
    if (s.rb < 0 && !this.solid(ex, by) && !this.floorAt(ex, by)) { this.hold = this.moon ? 30 : 32; return true; }
    for (const f of this.foes) if (!f.dead && f.x > s.x && f.x - s.x < 42 && f.x - s.x > 20 && Math.abs(f.y + f.h - s.y - HH) < 20) { this.hold = f.spiky ? 22 : 13; return true; }
    return false;
  }

  moveFoes() {
    const s = this.s;
    for (const f of this.foes) {
      if (f.dead) { f.dead++; f.vy = Math.min(4, (f.dead === 2 ? -2 : f.vy) + .25); f.y += f.vy; continue; }
      if (f.x > s.x + 420) continue;
      f.ph++;
      if (f.b === "fly") { f.x += f.vx * .6; f.y = f.y0 + Math.round(Math.sin(f.ph * .05) * 9); }
      else if (f.b === "leap") { const k = f.ph % 150; f.y = f.y0 + 26 - (k < 70 ? Math.round(Math.sin(k / 70 * Math.PI) * 74) : 0); }
      else if (f.b !== "stand") {
        const nx = f.x + f.vx, ax = Math.floor((f.vx < 0 ? nx : nx + f.w) / TS), ay = Math.floor((f.y + f.h - 2) / TS);
        if (this.wallAt(ax, ay) || (f.on && !this.solid(ax, ay + 1))) f.vx = -f.vx; else f.x = nx;
        f.vy = Math.min(4, f.vy + .3); f.y += f.vy; f.on = false;
        const fy = Math.floor((f.y + f.h) / TS);
        if (this.solid(Math.floor((f.x + f.w / 2) / TS), fy)) { f.y = fy * TS - f.h; f.vy = 0; f.on = true; if (f.b === "hop" && f.ph % 70 === 0) f.vy = -3.4; }
      }
    }
  }
}

if (typeof module !== "undefined") module.exports = { Run, TS, HW, HH, RUN, LAST };
/* The picture of a running stretch: sky, far scenery, ground, coins, enemies, the hero, weather.
   Everything is drawn in game pixels; the canvas is enlarged by whole device pixels, as in the game. */
const hex = (r, g, b) => "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const rgb = h => { h = h.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k); };
const rgba = (h, a) => "rgba(" + rgb(h).join(",") + "," + a + ")";
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const chance = k => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };      // the same "random" number for the same k
const NIGHTFALL = "#0d0a22";           // the colour of the page under the first screen
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/* a sky in few colours, one passing into the next through dots */
function skyPicture(w, h, stops, levels) {
  const c = canvas(w, h), x = c.getContext("2d"), im = x.createImageData(w, h), d = im.data;
  const cols = stops.map(s => [s[0], rgb(s[1])]), n = levels || 14, at = k => { let i = 0; while (i < cols.length - 2 && k > cols[i + 1][0]) i++; const a = cols[i], b = cols[i + 1], q = Math.max(0, Math.min(1, (k - a[0]) / (b[0] - a[0] || 1))); return [0, 1, 2].map(j => a[1][j] + (b[1][j] - a[1][j]) * q); };
  const pal = []; for (let i = 0; i <= n; i++) pal.push(at(i / n));
  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h - 1) * n, i = Math.floor(v), f = v - i;
    for (let k = 0; k < w; k++) { const p = pal[Math.min(n, i + (f > (BAYER[(y & 3) * 4 + (k & 3)] + .5) / 16 ? 1 : 0))], o = (y * w + k) * 4; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255; }
  }
  x.putImageData(im, 0, 0); return c;
}

/* sixteen masks from full to empty: one picture melts into another dot by dot */
const MASKS = []; function mask(ctx, k) {
  if (!MASKS.length) for (let i = 0; i <= 16; i++) { const c = canvas(4, 4), x = c.getContext("2d"); for (let j = 0; j < 16; j++) if (BAYER[j] >= i) x.fillRect(j & 3, j >> 2, 1, 1); MASKS.push(c); }
  return ctx.createPattern(MASKS[Math.max(0, Math.min(16, Math.round(k * 16)))], "repeat");
}

const pictures = {};
function picture(name) {
  if (!pictures[name]) { const im = new Image(); im.decoding = "async"; pictures[name] = { im, ok: false, wait: new Promise(r => { im.onload = () => { pictures[name].ok = true; r(im); }; im.onerror = () => r(null); }) }; im.src = name; }
  return pictures[name];
}
function mirrored(im, cw) { const c = canvas(im.width, im.height), x = c.getContext("2d"); for (let i = 0; i * cw < im.width; i++) { x.save(); x.translate((i + 1) * cw, 0); x.scale(-1, 1); x.drawImage(im, i * cw, 0, cw, im.height, 0, 0, cw, im.height); x.restore(); } return c; }

const HERO = { w: 26, h: 22, run: [1, 2, 3, 4, 5, 6], jump: 7 };
/* hero n (its number in the game), frame 0-7, the feet at x (middle), y; flip: to the left */
function drawHero(ctx, n, frame, x, y, flip, scale) {
  let p, sx, sy; const all = pictures["heroes.webp"];
  if (n < 2 && !(all && all.ok)) { p = picture("den.webp"); sx = frame * 26; sy = n * 22; } else { p = picture("heroes.webp"); sx = Math.floor(n / 85) * 208 + frame * 26; sy = n % 85 * 22; }
  if (!p.ok) return; const k = scale || 1;
  if (flip) { ctx.save(); ctx.translate(Math.round(x), 0); ctx.scale(-1, 1); ctx.drawImage(p.im, sx, sy, 26, 22, -13 * k, Math.round(y) - 22 * k, 26 * k, 22 * k); ctx.restore(); }
  else ctx.drawImage(p.im, sx, sy, 26, 22, Math.round(x) - 13 * k, Math.round(y) - 22 * k, 26 * k, 22 * k);
}

/* a light, soft but in game pixels */
function light(ctx, x, y, r, col, a) {
  const q = ctx.createRadialGradient(x, y, 0, x, y, r); for (const k of [0, .2, .4, .6, .8, 1]) q.addColorStop(k, rgba(col, a * (1 - k) * (1 - k)));
  ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = q; ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1); ctx.restore();
}
function disc(ctx, x, y, r) { x = Math.round(x); y = Math.round(y); r = Math.round(r); for (let i = -r; i <= r; i++) { const w = Math.round(Math.sqrt(r * r - i * i)); ctx.fillRect(x - w, y + i, w * 2 + 1, 1); } }
/* the burning spark: a star of eight even rays, thick in the middle */
function star(ctx, x, y, r, a, t) {
  const beat = .12 * Math.sin(t * .12 + x), arm = Math.max(1, Math.round(r * (.84 + beat))), slant = Math.round(r * (.62 - beat)), core = Math.round(r * .3); x = Math.round(x); y = Math.round(y);
  light(ctx, x, y, 6 + r * 3.2, "#ffe080", .55 * a); ctx.fillStyle = "rgba(255,247,209," + .92 * a + ")";
  for (let i = 1; i <= slant; i++) for (const u of [-i, i]) for (const v of [-i, i]) { ctx.fillRect(x + u, y + v, 1, 1); if (r > 5 && i < slant * .6) ctx.fillRect(x + u + (u > 0 ? -1 : 1), y + v, 1, 1); }
  ctx.fillRect(x - arm, y, arm * 2 + 1, 1); ctx.fillRect(x, y - arm, 1, arm * 2 + 1);
  ctx.fillStyle = "rgba(255,255,255," + a + ")"; for (let i = -core; i <= core; i++) { const w = core - Math.abs(i); ctx.fillRect(x - w, y + i, w * 2 + 1, 1); } ctx.fillRect(x - 1, y - 1, 3, 3);
}

/* petals, leaves, snow, rain, bubbles ... of a world */
class Weather {
  constructor(list, w, h) { this.list = list; this.w = w; this.h = h; this.p = []; this.t = 0; for (let i = 0; i < 260; i++) this.step(0); }
  step(dx) {
    this.t++; const { w, h } = this, area = Math.max(.6, w * Math.min(h, 300) / 90000) * (this.thin || 1);
    for (const e of this.list) {
      const every = e.every / area; if (Math.floor(this.t / every) === Math.floor((this.t - 1) / every)) continue;
      const n = Math.max(1, Math.floor(this.t / every) - Math.floor((this.t - 1) / every));
      for (let i = 0; i < n; i++) {
        const a = (e.a || Math.random() * 6.28) + (Math.random() - .5) * (e.spread || 0), sp = (e.sp || 0) * (.7 + Math.random() * .6);
        const q = { k: e.k, c: e.col[Math.random() * e.col.length | 0], x: Math.random() * w, y: Math.random() * h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: e.life * (.7 + Math.random() * .5), ph: Math.random() * 100, g: e.g || 0 };
        if (e.from === "top") { q.y = -6; q.x = Math.random() * (w + 120) - 20; q.life = Math.max(q.life, h / Math.max(.2, q.vy)); } else if (e.from === "right") { q.x = w + 6; q.life = Math.max(q.life, w / Math.max(.2, -q.vx)); } else if (e.from === "bottom") q.y = h - 20 - Math.random() * 40;
        this.p.push(q);
      }
    }
    if (this.p.length > 420) this.p.splice(0, this.p.length - 420);
    for (const q of this.p) { q.t++; q.vy += q.g; q.x += q.vx - dx * .8; q.y += q.vy; if (q.k === "petal" || q.k === "leaf" || q.k === "flake") q.x += Math.sin((q.t + q.ph) * .05) * .3; if (q.x < -30) q.x += w + 40; }
    this.p = this.p.filter(q => q.t < q.life && q.y < h - 2 && q.x < w + 130 && q.y > -20);
  }
  draw(ctx) {
    const K = this.dim || 1;
    for (const q of this.p) {
      const x = Math.round(q.x), y = Math.round(q.y), u = q.t / q.life, f = Math.min(1, u * 6, (1 - u) * 4); ctx.fillStyle = q.c; ctx.globalAlpha = K;
      switch (q.k) {
        case "petal": (q.t + q.ph >> 4) & 1 ? ctx.fillRect(x, y, 3, 2) : ctx.fillRect(x, y, 2, 3); break;
        case "leaf": (q.t + q.ph >> 4) & 1 ? (ctx.fillRect(x, y, 4, 2), ctx.fillRect(x + 1, y - 1, 2, 1)) : ctx.fillRect(x, y, 2, 4); break;
        case "flake": q.ph > 60 ? ctx.fillRect(x, y, 2, 2) : ctx.fillRect(x, y, 1, 1); break;
        case "rain": ctx.globalAlpha = .5 * K; ctx.fillRect(x, y, 1, 6); break;
        case "bubble": ctx.globalAlpha = K * .75 * f; ctx.fillRect(x + 1, y, 2, 1); ctx.fillRect(x, y + 1, 1, 2); ctx.fillRect(x + 3, y + 1, 1, 2); ctx.fillRect(x + 1, y + 3, 2, 1); break;
        case "steam": ctx.globalAlpha = K * .1 * f; disc(ctx, x, y, 4 + u * 9); break;
        case "swirl": ctx.globalAlpha = K * .5 * f; ctx.fillRect(x, y, 9, 1); ctx.fillRect(x + 4, y + 2, 7, 1); break;
        case "glint": case "spark": { ctx.globalAlpha = K * f; const a = u > .3 && u < .7 ? 2 : 1; ctx.fillRect(x - a, y, a * 2 + 1, 1); ctx.fillRect(x, y - a, 1, a * 2 + 1); break; }
        case "firefly": ctx.globalAlpha = K * f * (.55 + .45 * Math.sin((q.t + q.ph) * .14)); ctx.fillRect(x, y, 2, 2); break;
        case "ember": ctx.globalAlpha = K * f; ctx.fillRect(x, y, 2, 1); break;
        default: ctx.globalAlpha = K * .8 * f; ctx.fillRect(x, y, (q.ph | 0) % 3 ? 1 : 2, (q.ph | 0) % 3 ? 1 : 2);
      }
      ctx.globalAlpha = 1;
    }
  }
}

class Stage {
  /* cv: the canvas on the page; game: the packed data; opt.lift: free sky over the level */
  constructor(cv, game, opt) { this.cv = cv; this.ctx = cv.getContext("2d", { alpha: false }); this.g = game; this.opt = opt || {}; this.hero = 0; this.skies = {}; this.cam = 0; this.old = null; this.oldT = 0; this.w = 0; }
  size(w, h) { if (w === this.w && h === this.h) return; this.w = this.cv.width = w; this.h = this.cv.height = h; this.ctx.imageSmoothingEnabled = false; this.skies = {}; this.wx = null; this.old = null; }
  ready(i) { return Promise.all([this.strip(i).wait, picture("sky.webp").wait, picture("bits.webp").wait, picture("foes.webp").wait, picture(this.hero > 1 ? "heroes.webp" : "den.webp").wait]); }
  name(i) { return "w" + String(i + 1).padStart(2, "0") + ".webp"; }
  strip(i) { return picture(this.name(i)); }
  pic(name) { return (this.tint && this.tint[name]) || picture(name); }          // the night puts its dark copies here
  melt() { if (!this.w) return; this.old = canvas(this.w, this.h); this.old.getContext("2d").drawImage(this.cv, 0, 0); this.oldT = 0; }
  sky(i) {
    if (!this.skies[i]) { const s = this.g.sky[i].sky, up = Math.max(0, this.h - 240) / this.h; this.skies[i] = skyPicture(this.w, this.h, up > .05 ? [[0, mix(s[0], "#1a1450", .16)], [up, s[0]], [1, s[1]]] : [[0, s[0]], [1, s[1]]], Math.round(this.h / 22)); }
    return this.skies[i];
  }
  earth(base) {
    if (!this.soil || this.soil.width !== this.w || this.soil.base !== base) { const c = this.soil = canvas(this.w, base + 18), x = c.getContext("2d"); c.base = base; x.fillStyle = NIGHTFALL; for (let y = 0; y < c.height; y++) for (let k = 0; k < 4; k++) if (y / Math.max(14, c.height * .46) > (BAYER[(y & 3) * 4 + k] + .5) / 16) for (let q = k; q < this.w; q += 4) x.fillRect(q, y, 1, 1); }
    return this.soil;
  }
  /* what of the ground is in sight: the picture, the place in it, the width, the place on the screen, the upper edge. First the piece of a level,
     then the plain ground of a fight (the first columns of the end, again and again), then the end of the world with its castle */
  lands(run, cx) {
    const m = run.m, W = this.w, base = this.name(run.world), ends = (this.g.maps[run.world].w - LAST) * 16, cut = run.cut * 16, far = cut + run.gap * 16, out = [];
    const add = (name, sx, sy, from, to, top) => { const a = Math.max(from, cx), b = Math.min(to, cx + W); if (b > a) out.push([name, sx + a - from, sy, b - a, a - cx, top]); };
    if (m.p === undefined) add(base, 0, 0, 0, cut, 0); else add(this.more(run.world), 0, m.p * 240, 0, cut, 0);
    if (run.gap) for (let x = cut + Math.max(0, Math.floor((cx - cut) / 80)) * 80; x < Math.min(cx + W, far); x += 80) add(base, ends, 0, x, Math.min(x + 80, far), 206);
    add(base, ends, 0, far, far + LAST * 16, 0); return out;
  }
  more(i) { return "x" + String(i + 1).padStart(2, "0") + ".webp"; }
  /* the ground itself, or (row) only its lowest line of blocks, drawn from "row" down to "deep" */
  land(ctx, run, cx, cy, pic, row, deep) {
    for (const [name, sx, sy, n, x, top] of this.lands(run, cx)) { const p = pic(name); if (!p.ok) continue; if (!row) ctx.drawImage(p.im, sx, sy + top, n, 240 - top, x, cy + top, n, 240 - top); else for (let y = row; y < deep; y += 16) ctx.drawImage(p.im, sx, sy + 224, n, 16, x, cy + y, n, 16); }
  }
  follow(run, now) { const m = run.m, s = run.s, max = Math.max(0, (m.w + run.gap) * 16 - this.w), aim = Math.max(0, Math.min(max, s.x - (this.lead || Math.min(this.w * .32, 150)))); this.cam = now ? aim : this.cam + Math.max(-4, Math.min(4, (aim - this.cam) * .12)); if (Math.abs(aim - this.cam) < .3) this.cam = aim;
    // a low window (a small phone): it goes up with him
    const room = Math.max(0, 240 - this.h), up = Math.max(0, Math.min(room, 240 - this.h * .62 - s.y)); this.rise = now ? up : (this.rise || 0) + (up - (this.rise || 0)) * .08; if (Math.abs(up - this.rise) < .4) this.rise = up; }

  tick(run) {
    const before = this.was = this.cam; this.follow(run);
    if (this.wxFor !== run.world || !this.wx) { this.wx = new Weather(this.g.weather[run.world], this.w, this.h - (this.base ? this.base + 16 : 0)); this.wxFor = run.world; }
    this.wx.step(this.cam - before); if (this.old && ++this.oldT > 44) this.old = null;
  }

  /* the far scenery: mountains, clouds, the band at the horizon */
  far(ctx, run, cx, cy) {
    const { w, h, g } = this, S = g.sky[run.world], t = run.t, skyP = this.pic("sky.webp"); if (!skyP.ok) return;
    const put = (it, dx, dy) => { const r = g.rects[it[0]], x = Math.round(it[1] - cx * it[3] + dx); if (x < w && x + r[2] > 0) ctx.drawImage(skyP.im, r[0], r[1], r[2], r[3], x, Math.round(it[2] + cy + dy), r[2], r[3]); };
    const bands = S.bands.map(b => ({ p: b[1], f: () => { const r = g.rects[b[0]]; for (let x = -(Math.round(cx * b[1]) % r[2]); x < w; x += r[2]) { ctx.drawImage(skyP.im, r[0], r[1], r[2], r[3], x, Math.round(b[2] + cy), r[2], r[3]); if (b[2] < 1 && cy > 0) ctx.drawImage(skyP.im, r[0], r[1], r[2], 1, x, 0, r[2], cy + 1); if (this.base && b[2] + r[3] > 234) ctx.drawImage(skyP.im, r[0], r[1] + r[3] - 1, r[2], 1, x, Math.round(b[2] + cy) + r[3], r[2], this.base + 6); } } }));
    const items = S.items.filter(it => !this.noGlow || (it[4] !== "sun" && it[4] !== "moon")).map(it => ({ p: it[3], f: () => { if (it[4] === "batsil" || it[4] === "fishsil") put(it, -((t * .25) % 900), Math.round(Math.sin(t * .05 + it[1]) * 3)); else put(it, 0, 0); if (it[4] === "cloud") for (let u = 1; u * 118 < h - 200; u++) put(it, (u * 97) % 160 - 60, -u * 118); } }));
    for (const q of bands.concat(items).sort((a, b) => a.p - b.p)) q.f();
  }
  stars(ctx, cx, t, dim, from, to) { const { w, h } = this; const low = Math.max(h - 110, h * .6), n = Math.min(90, w * low / 420); for (let k = 0; k < n; k++) { const x = (chance(k) * (w + 20) - cx * .03 + 1e4 * (w + 20)) % (w + 20), y = chance(k + .5) * low; if (to && (y < from || y >= to)) continue; ctx.fillStyle = (t + k * 40) % 300 < 24 ? "rgba(255,255,255," + dim + ")" : "rgba(200,200,255," + .55 * dim + ")"; ctx.fillRect((x + w + 20) % (w + 20) | 0, y | 0, k % 9 ? 1 : 2, k % 9 ? 1 : 2); } }
  /* the ground with all that stands on it: castle, blocks, enemies */
  front(ctx, run, cx, cy) {
    const { w } = this, i = run.world, t = run.t, bits = picture("bits.webp"), used = this.pic("bits.webp"), known = this.g.foes.length;
    this.land(ctx, run, cx, cy, name => this.pic(name));
    this.living(ctx, run, cx, cy);
    if (bits.ok) for (const b of run.boxes) { const x = b.x * 16 - cx, up = b.hit ? Math.max(0, 8 - Math.abs(run.t - b.hit - 6) * 1.4) : 0; if (x > -16 && x < w) ctx.drawImage((b.hit ? used : bits).im, b.hit ? 0 : 16 * (1 + [0, 0, 1, 2, 1][(t >> 3) % 5]), 16 * (i + 1), 16, 16, x, Math.round(b.y * 16 + cy - up), 16, 16); }
    for (const f of run.foes) {
      const x = f.x + f.w / 2 - cx; if (x < -24 || x > w + 24 || f.y > (this.base ? 226 : 260)) continue; const foes = this.pic(f.k < known ? "foes.webp" : "beasts.webp"), row = (f.k < known ? f.k : f.k - known) * 40; if (!foes.ok) continue; if (!foes.flip) foes.flip = mirrored(foes.im, 40);
      const fr = f.dead ? 0 : (t >> 3) % 6, y = Math.round(f.y + f.h + cy); if (f.dead) { ctx.save(); ctx.translate(Math.round(x), y - 8); ctx.scale(1, -1); ctx.drawImage(foes.im, 0, row, 40, 40, -20, -28, 40, 40); ctx.restore(); } else ctx.drawImage(f.vx > 0 ? foes.flip : foes.im, fr * 40, row, 40, 40, Math.round(x) - 20, y - 36, 40, 40);
    }
  }
  coins(ctx, run, cx, cy) { const bits = picture("bits.webp"), t = run.t; if (bits.ok) for (const c of run.gold) if (!c.got && c.x > cx - 10 && c.x < cx + this.w) ctx.drawImage(bits.im, ((t >> 3) & 3) * 16, 0, 8, 14, c.x - cx, c.y + cy, 8, 14); }
  /* the ground goes on under the level and gets dark */
  under(ctx, run, cx, cy, more) { const base = this.base || 0, { h } = this; if (!base) return; this.land(ctx, run, cx, cy, name => this.pic(name), 240, 240 + base); if (more) more(); ctx.drawImage(this.earth(base), 0, h - base - 18); }
  dissolve(ctx) { if (!this.old) return; const x = this.old.getContext("2d"); x.globalCompositeOperation = "destination-in"; x.fillStyle = mask(x, this.oldT / 44); x.fillRect(0, 0, this.w, this.h); ctx.drawImage(this.old, 0, 0); }

  draw(run, more) {
    const { ctx, h, g } = this, i = run.world, S = g.sky[i], cx = Math.round(this.cam), cy = h - 240 - (this.base || 0) + Math.round(this.rise || 0);
    ctx.globalAlpha = 1; ctx.drawImage(this.sky(i), 0, 0); if (S.stars) this.stars(ctx, cx, run.t, 1);
    this.far(ctx, run, cx, cy); if (this.wx && S.biome === "pirate") this.wx.draw(ctx);
    this.under(ctx, run, cx, cy); this.front(ctx, run, cx, cy); this.coins(ctx, run, cx, cy); this.fire(ctx, run, cx, cy);
    if (more) more(ctx, cx, cy);
    this.drawRunner(ctx, run, cx, cy); this.effects(ctx, run, cx, cy);
    if (S.biome === "caves") this.dark(run, cx, cy);
    if (this.wx && S.biome !== "pirate") this.wx.draw(ctx);
    this.dissolve(ctx);
  }

  drawRunner(ctx, run, cx, cy) {
    const s = run.s, t = run.t; let fr = 0, x = s.x + 6 - cx, y = s.y + 16 + cy;
    if (run.state === "door") { if (run.st > 34) return; x += Math.min(12, run.st * .7); fr = HERO.run[(t >> 2) % 6]; if (run.st > 18) { ctx.save(); ctx.globalAlpha = 1 - (run.st - 18) / 16; } drawHero(ctx, this.hero, fr, x, y); if (run.st > 18) ctx.restore(); return; }
    if (run.state === "bubble") fr = HERO.jump; else if (!s.og) fr = HERO.jump; else if (s.vx > .2) fr = HERO.run[Math.floor(s.x / 8) % 6];
    if (s.inv > 0 && run.state === "run" && (t >> 2) & 1) return;
    drawHero(ctx, this.hero, fr, x, y);
    if (run.state === "bubble") { ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.fillStyle = "rgba(190,235,255,.28)"; disc(ctx, x, y - 9, 14); ctx.fillStyle = "#fff"; for (let a = 0; a < 40; a++) ctx.fillRect(Math.round(x + Math.cos(a / 40 * 6.283) * 14), Math.round(y - 9 + Math.sin(a / 40 * 6.283) * 14), 1, 1); ctx.fillRect(Math.round(x - 8), Math.round(y - 17), 3, 2); }
  }

  effects(ctx, run, cx, cy) {
    const bits = picture("bits.webp");
    for (const f of run.fx) {
      const x = f.x - cx, y = f.y + cy, u = f.t / f.n; ctx.globalAlpha = 1;
      if (f.k === "pop" && bits.ok) { const up = Math.sin(Math.min(1, u) * Math.PI) * 26; ctx.drawImage(bits.im, ((f.t >> 2) & 3) * 16, 0, 8, 14, Math.round(x), Math.round(y - up), 8, 14); }
      else if (f.k === "lost" && bits.ok) ctx.drawImage(bits.im, ((f.t >> 2) & 3) * 16, 0, 8, 14, Math.round(x + (f.i - 1) * f.t * .9), Math.round(y - f.t * 2.2 + f.t * f.t * .09), 8, 14);
      else if (f.k === "spark") { ctx.fillStyle = "#fff6c0"; for (let a = 0; a < 4; a++) { const d = 3 + f.t * .8; ctx.fillRect(Math.round(x + (a & 1 ? d : -d) * (a < 2 ? 1 : .2)), Math.round(y + (a & 2 ? d : -d) * (a < 2 ? .2 : 1)), 2, 2); } }
      else if (f.k === "dust") { ctx.globalAlpha = .8 * (1 - u); ctx.fillStyle = "#fff"; const d = f.i - 1.5; const r = 1 + (f.t < 9 ? 1 : 0); ctx.fillRect(Math.round(x - 6 + d * f.t * .35), Math.round(y - 2 - f.t * .22 * (1 + f.i % 2)), r + 1, r + 1); }
      else if (f.k === "burst") { ctx.fillStyle = "#e8fbff"; for (let a = 0; a < 10; a++) { const d = 12 + f.t * 1.1; ctx.fillRect(Math.round(x + Math.cos(a * .628) * d), Math.round(y + Math.sin(a * .628) * d), 2, 2); } }
      else if (f.k === "splash") { ctx.fillStyle = "#fff"; for (let a = 0; a < 7; a++) ctx.fillRect(Math.round(x + (a - 3) * (2 + f.t * .5)), Math.round(y - Math.sin(Math.min(1, u * 1.1) * Math.PI) * (16 - Math.abs(a - 3) * 3)), 2, 2); }
    }
    ctx.globalAlpha = 1;
  }

  /* what moves in the ground: geysers, columns of bubbles, the castle's fires and flags, the beacon */
  living(ctx, run, cx, cy) {
    const glow = this.noGlow ? () => {} : light, ink = this.tint ? this.tint.ink : c => c;
    const m = run.m, t = run.t, i = run.world, w = this.w, x0 = Math.max(0, cx >> 4), x1 = Math.min(m.w + run.gap - 1, (cx + w) >> 4), sea = this.g.sky[i];
    for (let y = 12; y < 14; y++) for (let x = x0; x <= x1; x++) {
      const c = run.tile(x, y), px = x * 16 - cx, py = y * 16 + cy;
      if (c === "G") { const p = (t + x * 31) % 200, on = p >= 140; if (on || p > 110) { const hh = on ? Math.min(46, (p - 139) * 9) * (p > 190 ? (200 - p) / 10 : 1) : 4 + (p % 5); ctx.fillStyle = ink("rgba(190,236,248,.75)"); ctx.fillRect(px + 4, py - hh, 8, hh); ctx.fillStyle = ink("#fff"); ctx.fillRect(px + 5 + (t >> 1) % 3, py - hh, 2, hh); ctx.fillRect(px + 2, py - hh - 2, 12, 3); ctx.fillRect(px + 1 + (t >> 2) % 3, py - hh - 4, 4, 2); ctx.fillRect(px + 10, py - hh - 5 + (t >> 2) % 3, 3, 2); } }
      if (c === "A") for (let k = 0; k < 9; k++) { const u = (t * 1.6 + k * 12 + x * 7) % 104, bx = px + 3 + (k * 5 + Math.round(Math.sin((t + k * 20) * .08) * 2)) % 11; ctx.fillStyle = ink("rgba(208,248,255," + (.9 - u / 130) + ")"); ctx.fillRect(bx, py - u, 2 + k % 2, 2 + k % 2); }
      if (c === "L" && y === 13 && run.tile(x, 12) !== "L") { const k = sea.biome === "shadow" || sea.biome === "halloween" ? "255,190,90" : "255,255,255"; ctx.fillStyle = ink("rgba(" + k + ",.55)"); const o = Math.round(Math.sin(t * .05 + x) * 3); ctx.fillRect(px + 4 + o, py + 1, 6, 1); ctx.fillRect(px + 9 - o, py + 4, 4, 1); }
    }
    // the castle: door, fires, pennants, beacon
    const C = this.g.castles[i], qx = run.castle * 16 - cx, gy = C.gy + cy; if (qx > w + 40) return;
    if (run.state === "door") { const d = Math.min(1, run.st / 14, Math.max(0, 48 - run.st) / 14); for (let y = -28; y < 0; y++) { const dc = y + 20.5, hf = dc < 0 ? Math.sqrt(Math.max(0, 64 - dc * dc)) : 8, a = Math.round(40 - hf), b = Math.round(40 + hf); if (b <= a || d <= 0) continue; const pw = Math.round(8 * (1 - d * .8)); ctx.fillStyle = ink("#1c100c"); ctx.fillRect(qx + a, gy + y, b - a, 1); ctx.fillStyle = ink("#8a5428"); ctx.fillRect(qx + a, gy + y, Math.max(0, Math.min(b, 32 + pw) - a), 1); const r = Math.max(a, 48 - pw); ctx.fillRect(qx + r, gy + y, Math.max(0, b - r), 1); } }
    C.torch.forEach((q, k) => { const fx = Math.sin(t * .31 + k * 2.3) * .5 + Math.sin(t * .17 + k) * .5, fh = 4 + Math.round(fx), tx = qx + q[0], ty = gy + q[1] + 1; glow(ctx, tx, ty - 3, 11, "#ff9838", .22); ctx.fillStyle = "#e84810"; ctx.fillRect(tx - 1, ty - fh, 3, fh); ctx.fillStyle = "#f8a020"; ctx.fillRect(tx - 1, ty - fh + 1, 3, fh - 2); ctx.fillStyle = "#ffe060"; ctx.fillRect(tx, ty - fh + 1, 1, fh - 1); });
    C.pen.forEach((q, k) => { for (let j = 0; j < 10; j++) { const hh = Math.max(1, Math.round(6 * (1 - j / 11))); ctx.fillStyle = ink("#" + C.flag[j < 7 ? 0 : 1]); ctx.fillRect(qx + q[0] + 1 + j, Math.round(gy + q[1] + 1 + (6 - hh) / 2 + Math.sin(t * .15 - j * .5 + k) * 1.3 * j / 10), 1, hh); } });
    for (const bx of [10, 62]) { for (let r = 0; r < 18; r++) { const o = Math.round(Math.sin(t * .05 + bx + r * .12) * r / 17 * 1.4), n = r > 14 ? r - 14 : 0; ctx.fillStyle = ink("#" + C.flag[0]); if (n) { ctx.fillRect(qx + bx + o, gy - 36 + r, 4 - n, 1); ctx.fillRect(qx + bx + o + 4 + n, gy - 36 + r, 4 - n, 1); } else ctx.fillRect(qx + bx + o, gy - 36 + r, 8, 1); if (r === 1) { ctx.fillStyle = ink("#" + C.flag[1]); ctx.fillRect(qx + bx + o + 1, gy - 35, 6, 1); } if (r > 3 && r < 9) { const kk = 2 - Math.abs(r - 6); ctx.fillStyle = ink("#" + C.flag[1]); ctx.fillRect(qx + bx + o + 3 - kk, gy - 36 + r, kk * 2 + 1, 1); } } }
  }

  /* the beacon burns: a star on the spire and sparks round it */
  fire(ctx, run, cx, cy) {
    if (run.state !== "door" || run.st < 35) return; const C = this.g.castles[run.world], t = run.t, lit = Math.min(1, (run.st - 34) / 26), bx = run.castle * 16 - cx + C.pole[0] - 1, by = C.gy + cy + C.pole[1] - 2;
    light(ctx, bx, by, 20 + 60 * lit, "#ffe080", .5 * lit); star(ctx, bx, by, 3 + 9 * lit, lit, t);
    for (let k = 0; k < 16; k++) { const u = (run.st - 40 - (k % 4) * 9) / 40; if (u > 0 && u < 1) { ctx.fillStyle = ["#fff6c0", "#ffd050", "#ff9ac0", "#a0f0ff"][k % 4]; const a = k * .785 + (k % 4), d = u * (34 + k % 3 * 10); ctx.globalAlpha = 1 - u; ctx.fillRect(Math.round(bx + Math.cos(a) * d), Math.round(by + Math.sin(a) * d + u * u * 26), 2, 2); ctx.globalAlpha = 1; } }
  }

  /* the caves: light is where he is, where the lamps are and where the crystals grow */
  dark(run, cx, cy) {
    if (!this.dk || this.dk.width !== this.w || this.dk.height !== this.h) this.dk = canvas(this.w, this.h);
    const x = this.dk.getContext("2d"); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, this.w, this.h); x.fillStyle = "rgba(6,4,20,.62)"; x.fillRect(0, 0, this.w, cy + 240);
    x.globalCompositeOperation = "destination-out"; const hole = (a, b, r) => { const q = x.createRadialGradient(a, b, r * .25, a, b, r); q.addColorStop(0, "rgba(0,0,0,.95)"); q.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = q; x.fillRect(Math.floor(a - r), Math.floor(b - r), Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1); };
    hole(run.s.x + 6 - cx, run.s.y + 6 + cy, 96); hole(run.castle * 16 + 40 - cx, 150 + cy, 100); for (const c of run.gold) if (!c.got) hole(c.x + 4 - cx, c.y + 7 + cy, 22); for (let k = 0; k < run.m.w; k += 13) hole(k * 16 + 90 - cx, 190 + cy, 52 + Math.round(Math.sin(run.t * .06 + k) * 2));
    this.ctx.drawImage(this.dk, 0, 0);
  }
}
/* The first screen at night. The beacons are out, so every world is dark. The spark in the hero's hands gives the colours back
   round him; when he lights the beacon, the whole world gets them back. The violet eye of the Shadow King watches him run. */
const NIGHT = [      // the sky from the top down to the horizon, the tint of the ground, the tint of what is far away
  { sky: ["#070618", "#130f3c", "#33256a", "#7d4583"], near: "#5b60ac", far: "#47448f" },
  { sky: ["#04081c", "#0a1c49", "#1b4272", "#9a5a6c"], near: "#566ca8", far: "#3c5490" },
  { sky: ["#0b0515", "#260f33", "#55203f", "#a84d33"], near: "#80588a", far: "#6a3f66" },
  { sky: ["#030919", "#0b1d42", "#234673", "#6a9cc0"], near: "#5a6eb4", far: "#3f5a9a" },
  { sky: ["#050d17", "#0f2a36", "#2a4454", "#96584a"], near: "#66708f", far: "#48607a" },
  { sky: ["#05040f", "#0b0a1e", "#151236", "#1e1c48"], near: "#8884c4", far: "#7a76b8" },
  { sky: ["#090316", "#1a0a32", "#361449", "#6e2a55"], near: "#948ac4", far: "#8078b0" },
  { sky: ["#020d0d", "#072a2a", "#124a44", "#478c62"], near: "#548589", far: "#3a6c70" },
  { sky: ["#0d041c", "#2c0e41", "#612461", "#b55284"], near: "#825ea8", far: "#6a4690" },
  { sky: ["#02081d", "#051f48", "#0d3f75", "#2678a0"], near: "#667fc0", far: "#5470b0" },
  { sky: ["#040812", "#0d1a32", "#233954", "#7c5f58"], near: "#5f6e96", far: "#44567e" },
  { sky: ["#0c0610", "#27131f", "#50302a", "#a06e34"], near: "#876a88", far: "#6a4c62" },
  { sky: ["#0c061f", "#2a1248", "#682b57", "#cc744c"], near: "#84699e", far: "#744c80" },
  { sky: ["#02020a", "#080820", "#141436", "#282858"], near: "#9696c8", far: "#8484bc" },
  { sky: ["#06030f", "#150a2b", "#2a1251", "#5f268a"], near: "#a094d0", far: "#8c80c0" }];

/* a round light whose edge breaks up into dots; r is even, so that few pictures are enough */
const LAMPS = {};
function lamp(r) {
  r = Math.max(4, Math.round(r / 2) * 2);
  if (!LAMPS[r]) {
    const n = r * 2 + 1, c = LAMPS[r] = canvas(n, n), x = c.getContext("2d"), im = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - r, j - r) / r, v = d < .4 ? 1 : Math.max(0, 1 - (d - .4) / .6), q = Math.min(1, Math.floor(v * v * (3 - 2 * v) * 5 + (BAYER[(j & 3) * 4 + (i & 3)] + .5) / 16) / 5); im.data[(j * n + i) * 4 + 3] = q * 255; }
    x.putImageData(im, 0, 0);
  }
  return LAMPS[r];
}

/* colours of things that are drawn, not taken from a picture, in the light of the night */
function inkOf(tint) { const T = rgb(tint), known = {}; return c => known[c] || (known[c] = c[0] === "#" ? hex(...rgb(c).map((v, k) => v * T[k] / 255)) : c.replace(/\((\d+),(\d+),(\d+)/, (_, ...v) => "(" + T.map((q, k) => Math.round(v[k] * q / 255)).join(","))); }

class NightStage extends Stage {
  constructor(cv, game) { super(cv, game); this.noGlow = true; this.open = 0; this.lx = this.ly = 0; this.blink = 200; this.embers = []; this.taps = []; this.mouse = null; this.eyeAt = null; this.nights = {}; this.jobs = []; this.gloom = 1; }
  size(w, h) { const same = w === this.w && h === this.h; super.size(w, h); if (!same) { this.back = this.scene = this.murk = null; this.now = -1; } }

  /* the pictures of world i in the colours of the night: made once, and only the parts of them that the world needs. "deal": the pieces of
     levels that were dealt for a game (quest.js) */
  dark(i) {
    const m = (this.deal || this.g.maps)[i], known = this.g.foes.length; if (this.nights[i] && this.nights[i].map === m) return this.nights[i];
    const N = NIGHT[i], R = this.g.rects, S = this.g.sky[i], once = a => [...new Set(a)], rows = once(m.f.map(f => this.deal ? PIECES.foes[f[0]][1] : f[0])), todo = [[this.name(i), N.near], ["sky.webp", N.far, once(S.bands.concat(S.items).map(q => q[0])).map(k => R[k])], ["bits.webp", N.near], ["foes.webp", N.near, rows.filter(k => k < known).map(k => [0, k * 40, 240, 40])]];
    if (m.p !== undefined) todo.push([this.more(i), N.near, [[0, m.p * 240, (m.w - LAST) * 16, 240]]]); if (rows.some(k => k >= known)) todo.push(["beasts.webp", N.near, rows.filter(k => k >= known).map(k => [0, (k - known) * 40, 240, 40])]);
    return this.nights[i] = { map: m, ink: inkOf(N.near), todo };
  }
  ready(i) { const m = (this.deal || this.g.maps)[i], all = [super.ready(i)]; if (m.p !== undefined) all.push(picture(this.more(i)).wait); if (this.deal && m.f.some(f => PIECES.foes[f[0]][1] >= this.g.foes.length)) all.push(picture("beasts.webp").wait); return Promise.all(all); }
  darken(all, [name, tint, parts]) {
    const p = picture(name); if (!p.ok) return; const c = canvas(p.im.width, p.im.height), x = c.getContext("2d"); parts = parts || [[0, 0, c.width, c.height]];
    for (const r of parts) x.drawImage(p.im, ...r, ...r); x.globalCompositeOperation = "multiply"; x.fillStyle = tint; for (const r of parts) x.fillRect(...r); x.globalCompositeOperation = "destination-in"; x.drawImage(p.im, 0, 0); all[name] = { im: c, ok: true };
  }
  night(i) { const all = this.dark(i); for (const job of all.todo.splice(0)) this.darken(all, job); return all; }
  /* a world begins: what the others needed goes, and what the dawn and the next world will need is made piece by piece while he runs */
  begins(i) {
    const j = (i + 1) % 15, keep = k => k === i || k === j; this.now = i; for (const k in this.skies) if (!keep(+k.replace(/\D+/, ""))) delete this.skies[k]; for (const k in this.nights) if (!keep(+k)) delete this.nights[k];
    const all = this.dark(j), later = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 200);
    const jobs = this.jobs = [() => this.dawnSky(i), () => this.veil("d", i), () => this.nightSky(j), () => this.veil("n", j), ...all.todo.map(() => () => { const q = all.todo[0]; if (q && picture(q[0]).ok) this.darken(all, all.todo.shift()); })];
    const next = () => { if (jobs === this.jobs && jobs.length) { jobs.shift()(); setTimeout(() => later(next), 160); } }; setTimeout(() => later(next), 900);
  }

  nightSky(i) { const k = "n" + i, low = (this.h - (this.base || 0) - 44) / this.h; return this.skies[k] || (this.skies[k] = skyPicture(this.w, this.h, NIGHT[i].sky.map((c, j) => [[0, .38, .74, 1][j] * low, c]).concat([[1, NIGHT[i].sky[3]]]), Math.round(this.h / 18))); }
  /* the dawn: still night where the words stand (down to this.clear), light only below them */
  dawnSky(i) {
    const k = "d" + i, s = this.g.sky[i].sky, low = (this.h - (this.base || 0) - 44) / this.h, c = Math.max(.3, Math.min(.72, (this.clear || this.h * .3) / this.h / low));
    return this.skies[k] || (this.skies[k] = skyPicture(this.w, this.h, [[0, mix(NIGHT[i].sky[0], s[0], .08)], [c * low, mix(s[0], "#1b1250", .76)], [(c + (1 - c) * .5) * low, mix(s[0], "#3a2a78", .3)], [(c + (1 - c) * .84) * low, mix(s[1], "#ffb86a", .42)], [low, mix(s[1], "#ffd890", .4)], [1, s[1]]], Math.round(this.h / 18)));
  }
  /* the sky once more over the clouds behind the words: they go out, dot by dot, so that nothing disturbs the reading */
  veil(kind, i) {
    const k = "v" + kind + i, n = Math.min(this.h, this.clear || 0), edge = 34; if (n < edge) return null;
    if (!this.skies[k]) {
      const c = this.skies[k] = canvas(this.w, n), x = c.getContext("2d"); x.fillRect(0, 0, this.w, n - edge);
      for (let y = n - edge; y < n; y++) for (let q = 0; q < 4; q++) if ((n - y) / edge > (BAYER[(y & 3) * 4 + q] + .5) / 16) for (let a = q; a < this.w; a += 4) x.fillRect(a, y, 1, 1);
      x.globalCompositeOperation = "source-in"; x.drawImage(kind === "n" ? this.nightSky(i) : this.dawnSky(i), 0, 0);
    }
    return this.skies[k];
  }
  /* behind the words the world is darker: a bridge or a rainbow there does not disturb the reading */
  shade(ctx) {
    const n = Math.min(this.h, this.clear || 0), m = Math.min(this.w, this.words || this.w); if (n < 20) return;
    if (!this.dusk || this.dusk.width !== m || this.dusk.height !== n) {
      const c = this.dusk = canvas(m, n), x = c.getContext("2d"), v = x.createLinearGradient(0, 0, 0, n), q = x.createLinearGradient(0, 0, m, 0); v.addColorStop(0, "#080620"); v.addColorStop(.8, "#080620"); v.addColorStop(1, "rgba(8,6,32,0)"); x.fillStyle = v; x.fillRect(0, 0, m, n);
      if (m < this.w) { q.addColorStop(0, "#000"); q.addColorStop(.64, "#000"); q.addColorStop(1, "rgba(0,0,0,0)"); x.globalCompositeOperation = "destination-in"; x.fillStyle = q; x.fillRect(0, 0, m, n); }
    }
    ctx.globalAlpha = .56; ctx.drawImage(this.dusk, 0, 0); ctx.globalAlpha = 1;
  }

  /* where the light of the beacon has come to: k 0..1 the whole sky, r the radius on the ground */
  beacon(run, cx, cy) { const C = this.g.castles[run.world], st = run.state === "door" ? run.st : 0; return { x: run.castle * 16 - cx + C.pole[0], y: C.gy + cy + C.pole[1], k: ease((st - 40) / 44), r: ease((st - 34) / 56) * Math.hypot(this.w, 260) * 1.25 }; }
  /* the spark: over his hand, at the castle it flies up to the spire */
  spark(run) {
    const s = run.s, bob = Math.sin(run.t * .13) * 1.5; if (run.state !== "door") return { x: s.x + 15, y: s.y - 8 + bob, on: true };
    const C = this.g.castles[run.world], u = ease((run.st - 12) / 22), x0 = s.x + 15, y0 = s.y - 8; return { x: x0 + (run.castle * 16 + C.pole[0] - x0) * u, y: y0 + (C.gy + C.pole[1] - y0) * u - Math.sin(u * Math.PI) * 14, on: run.st < 36 };
  }

  tick(run) {
    super.tick(run); this.wx.dim = .5; this.wx.thin = .55; const sp = this.spark(run), t = run.t;
    if (sp.on && t % 3 === 0) this.embers.push({ x: sp.x + Math.random() * 4 - 2, y: sp.y + 2, vx: -Math.random() * .5, vy: Math.random() * .3 - .35, t: 0, n: 26 + Math.random() * 26 });
    for (const e of this.embers) { e.t++; e.x += e.vx; e.y += e.vy; e.vy += .006; } this.embers = this.embers.filter(e => e.t < e.n);
    for (const q of this.taps) q.t++; this.taps = this.taps.filter(q => q.t < 34);
    // the eye: it opens slowly, follows him, blinks, and shuts when a beacon burns
    if (this.gloom > 0) this.gloom = Math.max(0, this.gloom - 1 / 84);
    const burns = run.state === "door" && run.st > 38, E = this.eyeAt; if (this.blink-- < 0) this.blink = 190 + Math.random() * 260;
    this.open += ((burns || this.gloom > .3 ? 0 : this.blink < 9 ? .1 : .86) - this.open) * (burns ? .16 : this.blink < 9 ? .5 : .07);
    if (E) { const cy = this.h - 240 - (this.base || 0), dx = run.s.x + 6 - this.cam - E.x, dy = run.s.y + cy - E.y; this.lx += (Math.max(-1, Math.min(1, dx / (this.w * .36))) - this.lx) * .08; this.ly += (Math.max(-1, Math.min(1, dy / 170)) - this.ly) * .08; }
  }

  /* the ground in its own colours, seen only through a mask of light */
  reveal(ctx, run, cx, cy, x, y, r, a) {
    const p = lamp(r), n = p.width, x0 = Math.round(x) - (n >> 1), y0 = Math.round(y) - (n >> 1); if (x0 > this.w || x0 + n < 0) return;
    const c = this.spot || (this.spot = canvas(272, 272)), z = c.getContext("2d"); z.globalCompositeOperation = "source-over"; z.setTransform(1, 0, 0, 1, 0, 0); z.clearRect(0, 0, 272, 272); z.setTransform(1, 0, 0, 1, -x0, -y0); this.front(z, run, cx, cy);
    z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = "destination-in"; z.drawImage(p, 0, 0); ctx.globalAlpha = a; ctx.drawImage(c, 0, 0, n, n, x0, y0, n, n); ctx.globalAlpha = 1;
  }

  draw(run) {
    const { ctx, w, h, g } = this, i = run.world, S = g.sky[i], t = run.t, cx = Math.round(this.cam), base = this.base || 0, cy = h - 240 - base, B = this.beacon(run, cx, cy), sp = this.spark(run), sx = Math.round(sp.x) - cx, sy = Math.round(sp.y) + cy, caves = S.biome === "caves", clear = caves ? 0 : Math.min(h, this.clear || 0);
    if (this.now !== i) this.begins(i); const N = this.night(i), dim = 1 - B.k * .85, over = (k, f) => { if (k > 0) { ctx.globalAlpha = k; f(); ctx.globalAlpha = 1; } };
    // the sky and what is far away
    ctx.globalAlpha = 1; ctx.drawImage(this.nightSky(i), 0, 0); over(B.k, () => ctx.drawImage(this.dawnSky(i), 0, 0)); if (!caves) this.stars(ctx, cx, t, dim, clear, h);
    this.tint = N; this.far(ctx, run, cx, cy); this.tint = null;
    if (B.k > 0) { const f = (this.back || (this.back = canvas(w, h))).getContext("2d"); f.clearRect(0, 0, w, h); this.far(f, run, cx, cy); over(B.k * .62, () => ctx.drawImage(this.back, 0, 0)); }
    if (clear) { const v = this.veil("n", i); if (v) { over(.8, () => ctx.drawImage(v, 0, 0)); over(.8 * B.k, () => ctx.drawImage(this.veil("d", i), 0, 0)); } this.stars(ctx, cx, t, dim, 0, clear); }
    if (this.eyeAt) bigEye(ctx, this.eyeAt.x, this.eyeAt.y, this.eyeAt.w, this.open, this.lx, this.ly, t, 1 - B.k * .75);
    if (S.biome === "pirate") this.wx && this.wx.draw(ctx);
    // the ground in the colours of the night, and over it, where there is light, in its own
    this.tint = N; this.front(ctx, run, cx, cy); this.tint = null;
    const C = g.castles[i], qx = run.castle * 16 - cx, fl = k => Math.round(Math.sin(t * .31 + k * 2.3) + Math.sin(t * .17 + k)) * 2, big = run.glow === undefined ? Math.max(84, Math.min(124, w * .2)) : Math.round(46 + 76 * run.glow), lights = [];
    if (sp.on) lights.push([sx - 4, sy + 6, big + fl(0), 1, "#ffb85a", .3]); if (this.mouse) lights.push([this.mouse.x, this.mouse.y, 56, .95, "#c8b0ff", .12]); for (const q of this.taps) lights.push([q.x, q.y, 14 + q.t * 2, 1 - q.t / 34, "#ffe9b0", .5 * (1 - q.t / 34)]);
    if (qx < w + 60 && B.r < 60) { const T = C.torch, mid = T.reduce((q, v) => [q[0] + v[0] / T.length, q[1] + v[1] / T.length], [0, 0]); this.reveal(ctx, run, cx, cy, qx + mid[0], C.gy + cy + mid[1] - 3, 42 + fl(1), .9); }
    if (run.shine) run.shine(this, lights, cx, cy);
    for (const q of lights) this.reveal(ctx, run, cx, cy, q[0], q[1], q[2], q[3]);
    if (B.r > 4) {
      const c = this.scene || (this.scene = canvas(w, 240)), z = c.getContext("2d"), q = z.createRadialGradient(B.x, B.y - cy, B.r * .55, B.x, B.y - cy, B.r); q.addColorStop(0, "#000"); q.addColorStop(1, "rgba(0,0,0,0)");
      z.globalCompositeOperation = "source-over"; z.clearRect(0, 0, w, 240); this.front(z, run, cx, 0); z.globalCompositeOperation = "destination-in"; z.fillStyle = q; z.fillRect(0, 0, w, 240); ctx.drawImage(c, 0, cy);
    }
    this.tint = N; this.under(ctx, run, cx, cy, B.k > 0 ? () => over(B.k, () => this.land(ctx, run, cx, cy, picture, 240, 240 + base)) : null); this.tint = null;
    this.shade(ctx);
    // what shines by itself
    if (qx < w + 60) C.torch.forEach((q, k) => light(ctx, qx + q[0], C.gy + cy + q[1] - 3, 24 + fl(k + 1), "#ff9838", .4)); for (const b of run.boxes) { const x = b.x * 16 + 8 - cx; if (!b.hit && x > -20 && x < w + 20) light(ctx, x, b.y * 16 + 8 + cy, 20, "#ffd060", .3); }
    for (const q of lights) light(ctx, q[0], q[1], q[2] * .8, q[4], q[5]);
    for (const c of run.gold) if (!c.got && c.x > cx - 10 && c.x < cx + w) light(ctx, c.x + 4 - cx, c.y + 7 + cy, 12, "#ffc040", .3); this.coins(ctx, run, cx, cy);
    this.fire(ctx, run, cx, cy); if (run.behind) run.behind(this, ctx, cx, cy);
    for (const e of this.embers) { ctx.globalAlpha = 1 - e.t / e.n; ctx.fillStyle = e.t % 7 < 4 ? "#ffe08a" : "#ff9a4a"; ctx.fillRect(Math.round(e.x) - cx, Math.round(e.y) + cy, 1, 1); } ctx.globalAlpha = 1;
    this.drawRunner(ctx, run, cx, cy); if (sp.on && !(run.state === "run" && run.s.inv > 0 && (t >> 2) & 1)) star(ctx, sx, sy, run.glow === undefined ? 3 : run.glow > .66 ? 4 : run.glow > .33 ? 3 : 2, 1, t); this.effects(ctx, run, cx, cy); if (run.before) run.before(this, ctx, cx, cy);
    if (this.wx && S.biome !== "pirate") this.wx.draw(ctx); this.dissolve(ctx);
    // the page opens in the dark: first only the spark is seen, then the world comes out of the night
    if (this.gloom > 0) {
      const c = this.murk || (this.murk = canvas(w, h)), z = c.getContext("2d"), p = lamp(24 + (1 - this.gloom) * 130); z.globalCompositeOperation = "source-over"; z.fillStyle = "#05040f"; z.fillRect(0, 0, w, h); z.globalCompositeOperation = "destination-out"; z.drawImage(p, sx - (p.width >> 1), sy - (p.width >> 1));
      over(ease(this.gloom * 1.15), () => ctx.drawImage(c, 0, 0)); if (sp.on) star(ctx, sx, sy, 3, 1, t); if (!(this.gloom > 0)) this.murk = null;
    }
  }
}
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

/* a puff of smoke: the same dots in another colour */
const PUFFS = {};
function puff(r, col) { const p = lamp(r), k = p.width + col; if (!PUFFS[k]) { const c = PUFFS[k] = canvas(p.width, p.width), x = c.getContext("2d"); x.drawImage(p, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, p.width, p.width); } return PUFFS[k]; }

/* the eye of the Shadow King, w pixels wide, in a cloud of smoke; lx, ly: where it looks */
const EYE = { key: "", c: null };
function bigEye(ctx, x, y, w, open, lx, ly, t, a) {
  const hw = Math.floor(w / 2), n = open < .07 ? 0 : Math.round(open * 40) / 40, hh = w * .29 * n, r = Math.min(w * .175, hh * 1.15), ix = Math.round(lx * w * .16), iy = Math.round(ly * hh * .3); x = Math.round(x); y = Math.round(y); ctx.save();
  for (let k = 0; k < 16; k++) { const v = t * .005 * (k % 2 ? 1 : -1) + k * .3927, p = puff(w * (.225 + .0525 * Math.sin(t * .021 + k * 1.7)), k % 3 ? "#0a0418" : "#3c1668"), q = p.width >> 1; ctx.globalAlpha = a * (k % 3 ? .62 : .42); ctx.drawImage(p, Math.round(x + Math.cos(v) * hw * (1.02 + .1 * Math.sin(k * 2.1))) - q, Math.round(y + Math.sin(v) * w * .25) - q); }
  ctx.globalAlpha = a; light(ctx, x, y, w * .95, "#9a34e0", .34 * open * a);
  const key = [w, n, n && ix, n && iy].join(), H = Math.ceil(w * .34) + 6; if (key !== EYE.key) { EYE.key = key; const c = EYE.c && EYE.c.width === hw * 2 + 3 ? EYE.c : (EYE.c = canvas(hw * 2 + 3, H * 2)), z = c.getContext("2d"); z.clearRect(0, 0, c.width, c.height); eyeball(z, hw + 1, H, w, hw, n, hh, r, ix, iy); }
  ctx.drawImage(EYE.c, x - hw - 1, y - H); ctx.restore();
}
function eyeball(ctx, x, y, w, hw, open, hh, r, ix, iy) {
  const row = (px, py, n, c) => { if (n > 0) { ctx.fillStyle = c; ctx.fillRect(px, py, 1, n); } };
  if (!open) { for (let i = -hw; i <= hw; i++) { const u = i / hw, e = Math.round((1 - u * u) * w * .1); row(x + i, y + e, Math.max(2, Math.round(w / 34)), "#8a52cc"); } for (const k of [-.66, -.34, 0, .34, .66]) for (let q = 0; q < w * .07; q++) row(Math.round(x + k * hw * (1 + q * .02)), Math.round(y + (1 - k * k) * w * .1) + 2 + q, 1, "#6a3aa4"); return; }
  for (let i = -hw; i <= hw; i++) {
    const u = i / hw, c = Math.pow(Math.max(0, 1 - u * u), .82), up = Math.round(c * hh), dn = Math.round(c * hh * .84), top = y - up, bot = y + dn, X = x + i;
    row(X, top - 3, up + dn + 7, "#0a0416"); row(X, top - 1, 1, "#a45cf0"); row(X, bot + 1, 1, "#6c34b0"); if (up + dn < 1) continue;
    row(X, top, bot - top + 1, Math.abs(u) > .82 ? "#6d5596" : Math.abs(u) > .62 ? "#8f78b4" : "#b7a3d2"); row(X, top, Math.round((up + dn) * .22), "#4d3878"); row(X, top + Math.round((up + dn) * .22), 1, "#7a62a2");
    const d = i - ix; for (const [k, col] of [[1, "#4c1046"], [.88, "#9c2478"], [.66, "#d83ca4"], [.42, "#ff7ccc"]]) { const R = r * k; if (Math.abs(d) >= R) break; const q = Math.sqrt(R * R - d * d), a0 = Math.max(top, Math.round(y + iy - q)), a1 = Math.min(bot, Math.round(y + iy + q)); row(X, a0, a1 - a0 + 1, col); }
    const sl = Math.max(1.2, r * .2); if (Math.abs(d) < sl) { const q = r * .9 * (1 - d * d / (sl * sl) * .75), a0 = Math.max(top, Math.round(y + iy - q)), a1 = Math.min(bot, Math.round(y + iy + q)); row(X, a0, a1 - a0 + 1, "#12041c"); }
  }
  if (hh > 7) { const g = Math.max(2, Math.round(w / 32)); ctx.fillStyle = "#fff"; ctx.fillRect(Math.round(x + ix - r * .55), Math.round(y + iy - r * .5), g, g); ctx.fillRect(Math.round(x + ix + r * .3), Math.round(y + iy + r * .35), Math.max(1, g >> 1), Math.max(1, g >> 1)); }
}
/* The window «Events»: the holidays of the game and their promo codes. events.json is made by tools/promo_make.gd (tools/promo/promo_gen.gd, _event);
   store/SITE.md says how it comes to the site. A code is seen only in its days, by the time of the server and by the days of Greenwich, as the game counts them. */
function Fest(page) {
  const { $, lang, still, dots, shape, effect } = page, T = JSON.parse($("#fest-words").textContent), door = $(".fest"), box = $("#events"), room = $("#fest-in"), DAY = 864e5;
  const column = ["en", "ru", "uk", "es", "pt"].indexOf(lang), put = (s, o) => s.replace("*", o);
  let all = [], shift = 0, asked = null, shown = "", raf = 0, beat = 0, scenes = [], t = 0;
  const now = () => Date.now() + shift, start = e => Date.parse(e.from + "T00:00:00Z"), end = e => Date.parse(e.until + "T00:00:00Z") + DAY, on = e => start(e) <= now() && now() < end(e);

  /* ---------------- the words */
  const el = (tag, cls, text) => { const q = document.createElement(tag); if (cls) q.className = cls; if (text !== undefined) q.textContent = text; return q; };
  const days = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }), ahead = new Intl.RelativeTimeFormat(lang, { numeric: "auto" }), unit = (n, u) => new Intl.NumberFormat(lang, { style: "unit", unit: u, unitDisplay: "long" }).format(n);
  const span = e => { const a = new Date(start(e)), b = new Date(start({ from: e.until })); return days.formatRange ? days.formatRange(a, b) : days.format(a) + " – " + days.format(b); };
  /* "38 days 4 hours"; in the last day a clock */
  const left = ms => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, two = n => String(n).padStart(2, "0"); return d ? unit(d, "day") + (h ? " " + unit(h, "hour") : "") : two(h) + ":" + two(Math.floor(s / 60) % 60) + ":" + two(s % 60); };
  const stem = e => e.id.replace(/\d+$/, ""), title = e => { const n = T.names[stem(e)], y = /\d\d$/.exec(e.id); return n ? put(n, y ? "20" + y[0] : "").trim() : e.name || T.h; };
  /* the code out of the file: promo_gen.gd, hide() */
  function seek(e) {
    if (!e.code) return ""; let x = 2166136261; for (const c of e.id + e.from) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; x = x || 1;
    try { return Array.from(atob(e.code), c => { x = (x ^ x << 13) >>> 0; x ^= x >>> 17; x = (x ^ x << 5) >>> 0; return String.fromCharCode(c.charCodeAt(0) ^ x & 255); }).join(""); } catch (q) { return ""; }
  }

  /* ---------------- the pictures: the ground of a world, its sky, what flies in the air */
  const SKY = {
    NEWYEAR: [4, "#0a1036", "#41479c", "snow", "#ffffff", "#bcd0ff"], XMAS: [4, "#0a1a2e", "#2c5a62", "snow", "#ffffff", "#ffe08a"], NICHOLAS: [4, "#120d3a", "#5a3f8c", "snow", "#ffffff", "#cfc4ff"],
    LUNAR: [12, "#2a0818", "#a02a2c", "lamp", "#ff5a3a", "#ffd06a"], VALENTINE: [9, "#2a0f3e", "#b0487a", "heart", "#ff5a80", "#ffb4c8"], MOTHER: [1, "#241448", "#a45a90", "heart", "#ff7a9a", "#ffd0dc"],
    WOMEN: [1, "#1a1650", "#8a5aa8", "leaf", "#ffb8d8", "#fff2a8"], EASTER: [1, "#142258", "#6a86c0", "leaf", "#ffd8ea", "#ffffff"], APRIL: [9, "#201048", "#6a4ab0", "bits", "#ffc94a", "#5ad0c8"],
    COSMOS: [14, "#05040f", "#232258", "star", "#ffffff", "#9fd0ff"], KIDS: [9, "#14205c", "#5a78c8", "bits", "#ff6a6a", "#ffe08a"], OCEAN: [10, "#04203c", "#1a7a98", "foam", "#bff4ff", "#6ad8f0"],
    FATHER: [12, "#1c1430", "#7a5040", "star", "#ffd06a", "#fff0c0"], CHOCO: [9, "#22100c", "#7a4428", "bits", "#a8643a", "#ffe4c0"], FRIENDS: [13, "#14265c", "#5a90c8", "star", "#ffe08a", "#ffffff"],
    CATDAY: [6, "#140f34", "#4c3c88", "star", "#ffd06a", "#b8a4ff"], UKRAINE: [3, "#0a2a6c", "#3a78c8", "bits", "#ffd23a", "#4a90ff"], SCHOOL: [3, "#1a1440", "#8a5a50", "leaf", "#ff9a3a", "#ffd06a"],
    GAMER: [15, "#0a0620", "#4a2a90", "bits", "#6affc0", "#ff5ab8"], PIRATE: [11, "#081a34", "#2a5a7c", "foam", "#e0f4ff", "#8ac8e8"], TEACHER: [3, "#1c1238", "#7a4c48", "leaf", "#ff8a3a", "#ffc94a"],
    HALLOWEEN: [7, "#0c0620", "#5a2a6c", "bat", "#1a0a28", "#ff9a2a"], BLACKFRIDAY: [15, "#050308", "#2c2040", "bits", "#ffc94a", "#ffffff"]
  }, GROUND = {1:[208,208],2:[0,192],3:[0,192],4:[0,192],5:[320,192],6:[16,192],7:[0,192],8:[0,192],9:[0,192],10:[0,192],11:[0,192],12:[32,192],13:[16,192],14:[0,192],15:[32,192]};
  const PIC = {
    gift: ["..yy...yy...", ".y..y.y..y..", "..yyyyyyy...", "aaaaayyaaaaa", "aaaaayyaaaaa", ".bbbbyybbbb.", ".bbbbyybbbb.", ".bbbbyybbbb.", ".bbbbyybbbb."],
    gem: ["..ccccc..", ".cwcccdc.", "cwccccddc", ".ccccddd.", "..cccdd..", "...ccd...", "....d...."],
    heart: ["a.a", "aaa", ".a."], leaf: ["aa.", ".aa"], star: [".a.", "aaa", ".a."], bat: ["a.....a", "aa.a.aa", ".aaaaa.", "...a..."], lamp: [".b.", "aaa", "aba", "aaa", ".b."], foam: [".a.", "a.a", ".a."], bits: ["a", "a"], snow: ["a"]
  };
  const stamp = (c, name, x, y, col) => PIC[name].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== ".") { c.fillStyle = col[row[i]]; c.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } });
  const GEM = { c: "#5ad8f0", w: "#e8fcff", d: "#2a8ac0" }, wrap = (a, b, y) => ({ a, b, y });
  function icon(name, col, px) { const p = PIC[name], c = el("canvas", "px-canvas"); c.width = p[0].length; c.height = p.length; shape(c, c.width, c.height, Math.max(1, Math.round(px * dots()))); stamp(c.getContext("2d"), name, 0, 0, col); c.setAttribute("aria-hidden", "true"); return c; }
  /* the holiday: the hero on his ground in the light, presents, the air full of snow, hearts, leaves; before the day only his shadow */
  function paint(q) {
    const c = q.x, W = q.cv.width, H = q.cv.height, s = SKY[stem(q.e)] || [1, "#120d3a", "#54409c", "bits", "#ffc94a", "#8ad0ff"], y = H - 9, m = W >> 1, g = GROUND[s[0]], im = picture("w" + String(s[0]).padStart(2, "0") + ".webp"), n = W >> 2;
    for (let i = 0; i < y; i += 4) { c.fillStyle = rgba(mix(s[1], s[2], i / y), 1); c.fillRect(0, i, W, 4); }
    const fly = far => { for (let i = far ? 0 : 1; i < n; i += 2) { const r = (i * 7919 % 97) / 97, up = s[3] === "foam" || s[3] === "lamp", v = s[3] === "star" ? .02 : far ? .12 : .22, u = (t * v + (i * 2749 % 101) / 101 * (H + 10)) % (H + 10) - 5, x = (r * W * 1.7 + i * 11 + (s[3] === "star" ? 0 : Math.sin(t * .02 + i) * 5)) % W, k = PIC[s[3]], tw = s[3] !== "star" || Math.sin(t * .05 + i * 2) > -.3; if (tw) { c.globalAlpha = far ? .55 : 1; stamp(c, far && k[0].length > 3 ? "snow" : s[3], x, up ? H - u : u, i % 3 ? { a: s[4], b: s[5] } : { a: s[5], b: s[4] }); } } c.globalAlpha = 1; };
    fly(true); light(c, m, y - 9, 30, q.on ? "#ffd06a" : "#8f7cff", q.on ? .8 : .5);
    if (im.ok) for (let x = m % 16 - 16; x < W; x += 16) c.drawImage(im.im, g[0], g[1], 16, 9, x, y, 16, 9); else { c.fillStyle = "#1c0f3f"; c.fillRect(0, y, W, 9); }
    if (q.on) { stamp(c, "gift", m - 34, y - 9, wrap("#ff6a5a", "#c83a3a", "#ffe08a")); stamp(c, "gift", m + 21, y - 9, wrap("#5ad0a0", "#2a9a78", "#fff2c0")); if (q.e.gems) stamp(c, "gem", m + 23, y - 20 + (still ? 0 : Math.round(Math.sin(t * .05) * 1.5)), GEM); }
    const h = q.e.heroes && q.e.heroes[0], beat = t % 260, up = !still && q.on && beat < 24 ? Math.round(Math.sin(beat / 24 * Math.PI) * 9) : 0;
    if (h === undefined) stamp(c, "gift", m - 6, y - 9, wrap("#ffc94a", "#d68a1c", "#ff5a5a")); else if (q.on) drawHero(c, h, up > 1 ? HERO.jump : !still && beat > 120 ? HERO.run[(t >> 2) % 6] : 0, m, y + 1 - up); else c.drawImage(shade(h, "#0c0722"), m - 13, y - 21);
    fly(false);
  }
  const shades = {};
  function shade(h, col) { const k = h + col, was = shades[k]; if (was && was.ok) return was; const f = canvas(26, 22), c = f.getContext("2d"), p = picture("heroes.webp"); drawHero(c, h, 0, 13, 22); c.globalCompositeOperation = "source-atop"; c.fillStyle = col; c.fillRect(0, 0, 26, 22); f.ok = p.ok; return shades[k] = f; }

  /* ---------------- the window */
  function card(e, live) {
    const a = el("article", "ev" + (live ? " live" : "")), cv = el("canvas", "px-canvas"), code = live ? seek(e) : ""; cv.setAttribute("aria-hidden", "true"); a.append(cv); scenes.push({ e, cv, on: live, x: null });
    const name = title(e), h = el("h3", "ev-name", name); h.style.setProperty("--long", name.length); a.append(h, el("p", "ev-days", span(e)));
    if (code) {
      const line = el("div", "ev-code"), out = el("output", "", code), b = el("button", "btn gold", T.copy); out.style.setProperty("--long", code.length); out.setAttribute("aria-label", T.code + ": " + code); b.type = "button"; b.addEventListener("click", () => copy(code, b, out)); line.append(out, b); a.append(line);
    } else a.append(el("p", "ev-shut", live ? T.later : put(T.locked, days.format(new Date(start(e))))));
    const clock = el("p", "ev-left"); a.append(clock); a.tick = () => { clock.textContent = put(live ? T.left : T.begins, left((live ? end(e) : start(e)) - now())); };
    const got = el("ul", "ev-gifts"), gift = (pic, big, small) => { const li = el("li"), w = el("span"); w.append(el("strong", "", big)); if (small) w.append(el("small", "", small)); li.append(pic, w); got.append(li); };
    for (const i of e.heroes || []) { const l = i - 250, face = el("canvas", "px-canvas"); face.width = 26; face.height = 22; shape(face, 26, 22, Math.max(1, Math.round(1.5 * dots()))); face.setAttribute("aria-hidden", "true"); const draw = () => { const c = face.getContext("2d"); c.clearRect(0, 0, 26, 22); if (live) drawHero(c, i, 0, 13, 22); else c.drawImage(shade(i, "#a596d0"), 0, 0); }; picture("heroes.webp").wait.then(draw); if (live && typeof HEROES !== "undefined") gift(face, HEROES.names[i][column], l < 0 ? "" : HEROES.titles[l][column] + ". " + put(T.set, HEROES.sets[Math.floor(l / 3)][column])); else gift(face, l < 0 ? T.random : T.legend, ""); }
    if (e.random) gift(icon("gift", wrap("#ffc94a", "#d68a1c", "#ff5a5a"), 2), e.random > 1 ? T.random + " × " + e.random : T.random); if (e.shots) gift(icon("gift", wrap("#5ad0a0", "#2a9a78", "#fff2c0"), 2), e.shots > 1 ? T.shot + " × " + e.shots : T.shot);
    if (e.gems) gift(icon("gem", GEM, 2.5), put(T.gems, e.gems)); a.append(got);
    if (code) a.append(el("p", "ev-how soon", put(T.wait, days.format(new Date(start({ from: e.until }))))));
    return a;
  }
  function copy(code, b, out) {
    const done = () => { b.textContent = T.copied; b.classList.add("done"); effect("coin", true); clearTimeout(b.t); b.t = setTimeout(() => { b.textContent = T.copy; b.classList.remove("done"); }, 2200); };
    const old = () => { const r = document.createRange(), s = getSelection(); r.selectNodeContents(out); s.removeAllRanges(); s.addRange(r); try { if (document.execCommand("copy")) done(); } catch (q) { /* the code stays marked */ } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, old); else old();
  }
  const lives = () => all.filter(on).sort((a, b) => end(a) - end(b)), coming = () => all.filter(e => start(e) > now()).sort((a, b) => start(a) - start(b)), sign = () => lives().map(e => e.id).join() + "|" + (coming()[0] || { id: "" }).id;
  function fill() {
    const l = lives(), c = coming(), main = l.length ? l : c.splice(0, 1); shown = sign(); scenes = []; room.textContent = "";
    if (!main.length) { room.append(el("p", "ev-none", T.none)); return; }
    for (const e of main) room.append(card(e, l.length > 0)); if (l.length) room.append(el("p", "ev-how", T.how));
    if (c.length) {
      const h = el("h3", "ev-next", T.next), ol = el("ol", "ev-list");
      for (const e of c.slice(0, 4)) { const li = el("li"), pic = el("canvas", "px-canvas"), w = el("span"), i = e.heroes && e.heroes[0]; pic.width = 26; pic.height = 22; shape(pic, 26, 22, Math.max(1, Math.round(1.5 * dots()))); pic.setAttribute("aria-hidden", "true"); if (i !== undefined) picture("heroes.webp").wait.then(() => pic.getContext("2d").drawImage(shade(i, "#8c7cc0"), 0, 0)); w.append(el("strong", "", title(e)), el("small", "", span(e))); li.append(pic, w, el("em", "", ahead.format(Math.ceil((start(e) - now()) / DAY), "day"))); ol.append(li); }
      room.append(h, ol);
    }
    fit(); tick();
  }
  function fit() { const d = dots(); for (const q of scenes) { const w = q.cv.parentNode.clientWidth, k = Math.max(1, Math.round(3 * d)); shape(q.cv, q.cv.width = Math.ceil(w * d / k), q.cv.height = innerHeight < 480 ? 38 : 50, k); q.x = q.cv.getContext("2d", { alpha: false }); q.x.imageSmoothingEnabled = false; paint(q); } }
  function tick() { if (sign() !== shown) { fill(); label(); return; } for (const a of room.children) if (a.tick) a.tick(); }
  function loop() { raf = requestAnimationFrame(loop); if (++beat % 2 || !box.open) return; t += 2; for (const q of scenes) paint(q); }
  /* the button on the first screen: what goes on now, or how long it is to the next holiday */
  function label() {
    const l = lives(), c = coming(); door.hidden = !l.length && !c.length; if (door.hidden) return; const e = l[0] || c[0], old = (() => { try { return localStorage.getItem("thalyx-event"); } catch (q) { return null; } })();
    door.classList.toggle("live", l.length > 0); door.classList.toggle("fresh", l.some(q => !(old || "").split(",").includes(q.id))); $("b", door).textContent = l.length ? title(e) : T.h; $("small", door).textContent = l.length ? T.here : title(e) + ", " + ahead.format(Math.ceil((start(e) - now()) / DAY), "day");
  }
  /* the list, once; the time is the one of the server that sent it, when the clock of the visitor is wrong */
  const ask = () => asked || (asked = fetch("events.json", { cache: "no-cache" }).then(r => { if (!r.ok) throw 0; const d = Date.parse(r.headers.get("date") || ""); if (d && Math.abs(d - Date.now()) > 9e5) shift = d - Date.now(); return r.json(); }).then(j => { all = (j.events || []).filter(e => e && typeof e.id === "string" && start(e) < end(e)); label(); }).catch(() => { asked = null; }));
  function open() {
    if (box.open) return; box.showModal(); box.scrollTop = 0; effect("select", true); document.documentElement.classList.add("feasting"); fill();
    Promise.all([ask(), page.book(), picture("heroes.webp").wait]).then(() => { if (!box.open) return; fill(); try { localStorage.setItem("thalyx-event", lives().map(e => e.id).join()); } catch (q) { /* it is simply not kept */ } label(); });
    if (!still) loop(); box.clock = setInterval(tick, 1000);
  }
  box.addEventListener("close", () => { cancelAnimationFrame(raf); clearInterval(box.clock); document.documentElement.classList.remove("feasting"); });
  box.addEventListener("click", e => { if (e.target === box || e.target.closest(".shut")) box.close(); });
  door.addEventListener("click", open); $("canvas", door).replaceWith(icon("gift", wrap("#ff6a5a", "#c83a3a", "#ffe08a"), 2.5));
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('a[href="#events"]'); if (a) { e.preventDefault(); e.stopPropagation(); open(); } }, true);
  addEventListener("resize", () => { if (box.open) fit(); }); setInterval(() => { if (asked && !box.open) label(); }, 60000);
  if (location.hash === "#events") { history.replaceState(history.state, "", location.pathname + location.search); open(); } else if (document.readyState === "complete") ask(); else addEventListener("load", () => setTimeout(ask, 400));
  return { open };
}
/* The page itself: the first screen, the road of lights, the bosses, the heroes, the game for two, the dawn. No other scripts, no counters. */
(() => {
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, lang = document.documentElement.lang, dots = () => window.devicePixelRatio || 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, soft = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  /* one clock for all pictures: sixty steps a second, and only for what is on the screen */
  const parts = []; let last = 0, acc = 0;
  const seen = new IntersectionObserver(es => { for (const e of es) { const p = parts.find(q => q.el === e.target); p.on = e.isIntersecting; if (p.on && !p.woke) { p.woke = true; if (p.wake) p.wake(); } } }, { rootMargin: "160px 0px" });
  function part(el, p) { p.el = el; p.dirty = true; parts.push(p); p.fit(); seen.observe(el); return p; }
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = now - last; last = now; if (dt > 120) dt = 17; if (Math.abs(dt - 1000 / 60) < 3) dt = 1000 / 60;
    acc += dt; let n = 0; while (acc > 16 && n < 5) { acc -= 1000 / 60; n++; } if (n === 5) acc = 0;
    for (const p of parts) if (p.on) { if (p.live) p.live(dt); else { for (let i = 0; i < n; i++) p.step(); if (n || p.dirty) { p.dirty = false; p.draw(); } } }
  }
  let wide = 0; addEventListener("resize", () => { if (window.fine) fine(); if (game && game.on) { game.fit(); scene.dirty = true; return; } for (const p of parts) if (p !== scene || innerWidth !== wide || !("ontouchstart" in window)) { p.fit(); p.dirty = true; } wide = innerWidth; });
  /* a canvas of whole game pixels: k device pixels each */
  function shape(cv, w, h, k) { cv.style.width = w * k / dots() + "px"; cv.style.height = h * k / dots() + "px"; }

  /* who presses the button: the written run of the stretch, then the pilot of demo.js, and on the phones further down at any time the visitor */
  class Hand {
    constructor(run) { this.run = run; this.auto = true; this.held = false; this.touched = -1e9; }
    load(i) { this.run.load(i); this.auto = performance.now() - this.touched > 6000; this.wild = this.held = this.down = false; this.flips = GAME.maps[i].run; this.k = 0; this.left = this.flips[0]; }
    press() { this.touched = performance.now(); this.held = true; this.auto = false; }
    lift() { this.held = false; }
    /* is the button down in this step? A visitor who has let go: after a few seconds, or before a wall, the hero goes on by himself */
    next() {
      const r = this.run; if (!this.auto && !this.held && (r.s.still > 40 || performance.now() - this.touched > 4000)) this.auto = this.wild = true;
      if (!this.auto) return this.held; if (this.wild) return r.pilot();
      while (this.left === 0 && this.k < this.flips.length - 1) { this.left = this.flips[++this.k]; this.down = !this.down; } if (this.left > 0) this.left--; else this.down = false; return this.down;
    }
    told(e) { if (e === "fall" || e === "lift" || e === "hurt") this.wild = true; }
  }

  /* ------------------------------------------------ the first screen */
  const first = $("#game"), world = $("#world"), stage = new NightStage(world, GAME), run = new Run(GAME.maps, GAME.foes), hand = new Hand(run), lamps = $$(".lamps button"), rules = $$(".stops p").map(e => e.textContent), names = $$(".stops h3").map(e => e.textContent), purse = $("#coins"), nowName = $(".now-name"), nowRule = $(".now-rule"), hold = $(".hold");
  let playing = !still, want = 0, begun = false, hero = 0, game = null;
  const scene = part(first, {
    fit() {
      if (game && game.on) { game.fit(); return; } const d = dots(), w = first.clientWidth; first.style.setProperty("--need", "0px");
      const H = first.clientHeight, deck = $(".deck").offsetHeight, text = $(".title .acts").getBoundingClientRect().bottom - first.getBoundingClientRect().top;
      // broad: the words on the left, the hero in the middle, the eye on the right; otherwise one under the other
      const broad = w >= 1000 || (w >= 700 && H < 480), least = Math.ceil((w < 700 || H < 480 ? 1.3 : 1.5) * d), most = Math.max(least, Math.min(Math.floor(w * d / 288), Math.ceil(4 * d))); let k = most;
      while (k > least && text + 14 + (broad ? 130 : 168) * k / d + deck > H) k--; k = Math.max(k, Math.ceil(w * d / 1000));
      const need = Math.ceil(text + 14 + (broad ? 84 : 150) * k / d + deck); first.style.setProperty("--need", need + "px");
      const z = this.z = k / d, hh = Math.max(H, need), lw = Math.ceil(w / z), lh = Math.ceil(hh / z); stage.base = Math.max(0, Math.round(deck / z) - 6); stage.clear = Math.round(text / z) + 6; stage.lead = broad ? Math.round(lw * .47) : 0; stage.words = broad ? Math.round(($(".logo .fg").getBoundingClientRect().right + 60) / z) : 0; stage.size(lw, lh); shape(world, lw, lh, k); if (begun) stage.follow(run, true);
      if (broad) stage.eyeAt = { x: Math.round(w * .77 / z), y: Math.round(clamp(hh * .27, 130, 330) / z), w: Math.round(clamp(w * .2, 180, 460) / z) };
      else { const free = hh - deck - 122 * z - text; stage.eyeAt = { x: lw >> 1, y: Math.round((text + free * .5) / z), w: Math.round(clamp(free * 1.4, 96, Math.min(w * .46, 280)) / z) }; }
    },
    step() { if (playing && begun) { run.step(hand.next(), happened); stage.tick(run); } },
    draw() { if (begun) stage.draw(run); }
  });
  function happened(e) {
    effect(e); hand.told(e); if (e === "coin" || e === "hurt") purse.textContent = run.coins;
    if (e === "lit") setTimeout(() => { lamps[run.world].parentNode.classList.add("lit"); if (!$(".lamps li:not(.lit)")) nowRule.textContent = nowRule.dataset.all; }, 420);
    if (e === "next") go(run.world + 1);
  }
  function go(i) {
    i = (i + 15) % 15; want = i;
    stage.ready(i).then(() => {
      if (want !== i || (begun && i === run.world && run.t < 5)) return;
      if (begun) stage.melt(); hand.load(i); stage.follow(run, true); begun = true; scene.dirty = true;
      lamps.forEach((b, k) => k === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")); nowName.textContent = names[i]; nowRule.textContent = rules[i]; stage.strip((i + 1) % 15);
    });
  }
  const spot = e => { const r = world.getBoundingClientRect(); return { x: (e.clientX - r.left) / scene.z, y: (e.clientY - r.top) / scene.z, t: 0 }; }, plays = () => game && game.on;
  world.addEventListener("pointerdown", e => { if (!e.button && e.pointerType !== "mouse" && !plays()) stage.taps.push(spot(e)); });
  world.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !plays()) stage.mouse = spot(e); }); world.addEventListener("pointerleave", () => { stage.mouse = null; });
  world.addEventListener("contextmenu", e => e.preventDefault());

  /* ------------------------------------------------ the game on this screen: play.js is loaded when the page has come to rest, or at once when somebody wants to play */
  const feast = $("#events"); let coming = null, pick = null; const runs = $$(".run-now"), quiet = () => { try { return !!JSON.parse(localStorage.getItem("thalyx-run")).mute; } catch (e) { return false; } };
  const arcade = () => coming || (coming = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "play.js"; s.onload = () => ok(game = Arcade(desk)); s.onerror = () => { coming = null; s.remove(); no(); }; document.body.append(s); }));
  function launch(o) { runs.forEach(b => b.classList.add("wait")); if (!quiet() && !loud) hear(true); arcade().then(g => g.start(o || (pick === null ? undefined : { world: pick }))).catch(() => {}).finally(() => runs.forEach(b => b.classList.remove("wait"))); }
  const desk = {
    $, $$, first, world, stage, scene, still, dots, shape, nowName, nowRule, purse, rules, effect: (e, far) => effect(e, far), dj: at => dj(at), loud: () => loud, ear(b) { ears.push(b); b.addEventListener("click", () => hear(!loud)); hear(loud, true); }, order(...names) { if (loud && S) S.order(names); },
    wear(h) { hero = stage.hero = h; }, called: h => typeof HEROES === "undefined" ? String(h + 1) : HEROES.names[h][column],
    /* the game is over: the hero runs by himself again, in the world where it ended */
    home(w) { scene.live = null; begun = false; pick = null; purse.textContent = run.coins; scene.fit(); go(w); }
  };
  for (const b of runs) b.addEventListener("click", () => launch()); world.addEventListener("click", () => { if (!plays()) launch(); });
  addEventListener("keydown", e => { const a = document.activeElement; if (!plays() && !feast.open && !e.repeat && (e.code === "Space" || (a === world && e.code === "Enter")) && (a === world || a === document.body) && first.getBoundingClientRect().bottom > innerHeight * .4) { e.preventDefault(); launch(); } });
  addEventListener("load", () => setTimeout(() => { if (!(navigator.connection && navigator.connection.saveData) || location.hash.startsWith("#duel")) arcade().catch(() => {}); }, location.hash.startsWith("#duel") ? 0 : 1800));
  function pause(p) { playing = !p; hold.classList.toggle("off", p); hold.title = p ? hold.dataset.go : hold.dataset.pause; hold.setAttribute("aria-label", hold.title); }
  hold.addEventListener("click", () => pause(playing)); pause(still);
  lamps.forEach((b, i) => b.addEventListener("click", () => { pick = i; go(i); effect("select"); }));
  if (still) stage.ready(0).then(() => { stage.gloom = 0; for (let i = 0; i < 90; i++) stage.tick(run); });
  go(0);

  /* ------------------------------------------------ the sound: off until the visitor wants it. sound.js, loaded only then, is the synthesizer of the game with its tunes */
  const ears = $$(".voice, .tune"), ear = $(".ear"); let loud = false, air = null, S = null, rung = 0, rang = 0, chain = 0, tune = "", due = "";
  const NOISES = { cap: "boing", back: "pop", lit: "beacon", burnt: "poof", fade: "poof", boss: "roar", throw: "whoosh", pop: "boom", fall: "splash", land: "" };      // the others have the names of what happened
  function effect(e, far) {
    if (!loud || !S || (!far && !scene.on && e !== "select" && e !== "tick")) return; const now = performance.now();
    if (e === "coin") { rung = now - rang < 420 ? Math.min(rung + 1, 4) : 0; rang = now; S.effect("coin" + rung); } else if (e === "stomp") S.effect("stomp" + Math.min(7, chain++)); else S.effect(e in NOISES ? NOISES[e] : e); if (e === "land") chain = 0;
  }
  function hear(on, same) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; loud = on;
    if (same) { /* only a new button wants to know */ } else if (on) { air = air || new A(); air.resume(); if (!S) { const s = document.createElement("script"); s.src = "sound.js"; s.onload = () => { S = Sound; S.wake(air); dj(true); }; document.body.append(s); } else dj(true); } else if (air) air.suspend();
    for (const b of ears) { const t = on ? b.dataset.off : b.dataset.on; b.classList.toggle("on", on); if (b.classList.contains("tune")) b.textContent = t; else { b.title = t; b.setAttribute("aria-label", t); } } showEar();
  }
  /* the tune of what is on the screen: the world of the first screen, the world of the road, the boss; elsewhere the last one goes on, softer */
  function dj(at) {
    if (!loud || !S || !film.paused) return; if (plays()) { const name = game.tune(); if (name !== tune) { tune = name; S.play(name); } due = name; S.light(game.bright(), false); S.loud(game.soft() ? .45 : 1); return; } const mid = innerHeight / 2, here = e => { const r = e.getBoundingClientRect(); return r.top < mid && r.bottom > mid; }, top = here(first);
    const name = top || !tune ? "w" + (run.world + 1) : here($("#road")) ? "w" + (road.sel + 1) : here($("#bosses")) ? "b" + (boss + 1) : tune;
    if (name !== tune && (at || top || name === due)) { tune = name; S.play(name); } due = name; S.light(!top || (run.state === "door" && run.st > 34), at); S.loud(top ? 1 : .7);
  }
  const showEar = () => ear.classList.toggle("show", loud && !scene.on);
  setInterval(() => { dj(false); showEar(); }, 600); ears.forEach(b => b.addEventListener("click", () => hear(!loud))); hear(false);
  document.addEventListener("visibilitychange", () => { if (loud && air) document.hidden ? air.suspend() : air.resume(); });

  /* ------------------------------------------------ the road of lights: scripts/story/story.gd, _panorama */
  const NODE = [150, 160, 146, 172, 184, 190, 176, 150, 140, 188, 162, 134, 88, 36, 118], LAND = [150, 160, 146, 138, 142, 140, 148, 150, 140, 166, 168, 134, 150, 146, 118];
  const map = $("#map"), mx = map.getContext("2d", { alpha: false }), stops = $(".stops"), stop = $$(".stops li"), prev = $(".prev"), next = $(".next");
  function eye(ctx, x, y, w, open, look, a, line) {
    const hw = w / 2, hh = w * .32 * open; x = Math.round(x); y = Math.round(y); ctx.globalAlpha = a;
    if (open < .08) { ctx.fillStyle = line; for (let i = -hw; i <= hw; i++) { const u = i / hw; ctx.fillRect(x + i, Math.round(y + (1 - u * u) * w * .17), 1, 2); } for (const k of [-.5, 0, .5]) for (let q = 0; q < 4; q++) ctx.fillRect(Math.round(x + k * hw * (1 + q * .1)), Math.round(y + (1 - k * k) * w * .17) + 1 + q, 1, 1); ctx.globalAlpha = 1; return; }
    const r = Math.min(w * .24, hh * .98), ix = look * w * .14;
    for (let i = -Math.ceil(hw); i <= hw; i++) { const u = i / hw, e = Math.round(Math.max(0, 1 - u * u) * hh); ctx.fillStyle = line; ctx.fillRect(x + i, y - e - 1, 1, e * 2 + 3); if (e > 0) { ctx.fillStyle = "#efe4f4"; ctx.fillRect(x + i, y - e, 1, e * 2 + 1); const d = i - ix; if (Math.abs(d) < r) { const c = Math.min(e, Math.round(Math.sqrt(r * r - d * d))); ctx.fillStyle = "#d838a0"; ctx.fillRect(x + i, y - c, 1, c * 2 + 1); if (Math.abs(d) < r * .62) { const c2 = Math.min(e, Math.round(Math.sqrt(r * r * .38 - d * d))); ctx.fillStyle = "#8c2468"; ctx.fillRect(x + i, y - c2, 1, c2 * 2 + 1); } if (Math.abs(d) < 1) { ctx.fillStyle = "#140818"; ctx.fillRect(x + i, y - Math.round(Math.min(e, r * .85)), 1, Math.round(Math.min(e, r * .85)) * 2 + 1); } } } }
    ctx.fillStyle = "#fff"; if (hh > 4) ctx.fillRect(Math.round(x + ix - r * .6), Math.round(y - r * .6), 2, 2); ctx.globalAlpha = 1;
  }
  const road = {
    sel: 0, at: -.6, own: false, lit: Array(15).fill(0), dawn: 0, t: 0, cam: 0, skies: {},
    fit() { const d = dots(), w = map.parentNode.clientWidth, k = Math.max(1, w < 700 ? Math.ceil(1.3 * d) : Math.max(Math.round(2 * d), Math.ceil(w * d / 900))); this.v = map.width = Math.ceil(w * d / k); map.height = 240; this.W = Math.max(640, this.v); shape(map, this.v, 240, k); this.scale = k / d; mx.imageSmoothingEnabled = false; this.skies = {}; this.cam = this.aim(); },
    wake() { picture("den.webp"); },
    node(i) { return [Math.round(lerp(16, this.W - 18, i / 14)), NODE[i]]; },
    place(f) { if (f < 0) return [16 + f * 60, 150]; const i = Math.min(13, Math.floor(f)), u = f - i, a = this.node(i), b = this.node(i + 1); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * 16]; },
    aim() { return Math.round(clamp(this.place(this.at)[0] - this.v / 2, 0, this.W - this.v)); },
    land(x) { const u = clamp((x - 16) / (this.W - 34), 0, 1) * 14, i = Math.min(13, Math.floor(u)); let y = lerp(LAND[i], LAND[i + 1], soft(0, 1, u - i)); if (u > 13.2) y = Math.min(y, 150 - (u - 13.2) * 40); return y; },
    step() {
      this.t++; if (!this.own) this.glide(); const d = this.sel - this.at; if (d) { const v = clamp(Math.abs(d) * .05, .03, .2); this.at = Math.abs(d) <= v ? this.sel : this.at + Math.sign(d) * v; if (still) this.at = this.sel; }
      for (let i = 0; i < 15; i++) this.lit[i] = clamp(this.lit[i] + (i <= this.at + .001 ? .06 : -.05), 0, 1);
      this.dawn = clamp(this.dawn + (this.sel === 14 && this.lit[14] === 1 ? .008 : -.03), 0, 1); const c = this.aim(); this.cam += (c - this.cam) * .14; if (Math.abs(c - this.cam) < .5) this.cam = c;
    },
    draw() {
      const x = mx, W = this.W, t = this.t, D = this.dawn, L = this.lit, open = clamp(.25 + this.at / 14, 0, 1) * (1 - D) * (t % 260 < 8 ? .2 : 1), C = GAME.cols, cam = Math.round(this.cam), q = Math.round(D * 24) / 24, dk = .3 * open;
      if (!this.skies[q]) this.skies[q] = skyPicture(this.v, 240, [[0, mix("#0a0a2c", "#5a86d0", q)], [.46, mix("#1a1a52", "#f0a890", q)], [1, mix("#33307a", "#ffe2a0", q)]], 22);
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.skies[q], 0, 0); x.fillStyle = "rgba(8,4,15," + dk + ")"; x.fillRect(0, 0, this.v, 240); x.setTransform(1, 0, 0, 1, -cam, 0);
      if (D < 1) for (let i = 0; i < W / 8; i++) { x.fillStyle = "rgba(216,224,255," + (.45 + .4 * Math.sin(t * .05 + i * 1.9)) * (1 - D) + ")"; x.fillRect((i * 97 + 13 * (i % 7)) % W, i * 41 % 128, 1, 1); }
      if (!this.top) { this.top = canvas(4, 40); const z = this.top.getContext("2d"); z.fillStyle = NIGHTFALL; for (let y = 0; y < 40; y++) for (let k = 0; k < 4; k++) if (1 - y / 38 > (BAYER[(y & 3) * 4 + k] + .5) / 16) z.fillRect(k, y, 1, 1); } x.fillStyle = x.createPattern(this.top, "repeat"); x.fillRect(cam, 0, this.v, 40);
      const mo = this.node(13); x.fillStyle = mix("#4a4a78", "#e8e4d0", .25 + .75 * L[13]); disc(x, mo[0], mo[1] + 9, 17); x.fillStyle = "rgba(0,0,0,.12)"; disc(x, mo[0] - 6, mo[1] + 13, 3); disc(x, mo[0] + 6, mo[1] + 17, 2);
      x.fillStyle = mix("#1c1c4c", "#8a90c0", D * .7); for (let i = 0; i * 64 - 64 < W; i++) { const a = i * 64 - 20, hh = 26 + i * 37 % 23; for (let y = Math.round(148 - hh); y < 170; y++) { const s = Math.round((y - 148 + hh) / (22 + hh) * 44); x.fillRect(a - s, y, s * 2 + 1, 1); } }
      for (let a = Math.floor(cam / 3) * 3; a < cam + this.v; a += 3) {
        const u = clamp((a - 16) / (W - 34), 0, 1) * 14, i = Math.min(13, Math.floor(u)), k = soft(.25, .75, u - i), l = lerp(L[i], L[i + 1], k); let hc = mix(C[i][3], C[i + 1][3], k), gc = mix(C[i][4], C[i + 1][4], k);
        if (u > 12.4) { const z = clamp((u - 12.4) / .8, 0, 1); hc = mix(hc, "#4a3078", z); gc = mix(gc, "#2a1a48", z); }
        const f = clamp(.2 + .5 * l + .45 * D, 0, 1), y = Math.round(this.land(a)); x.fillStyle = mix("#0c0a24", gc, f * .62); x.fillRect(a, y, 3, 240 - y); x.fillStyle = mix("#0c0a24", hc, f); x.fillRect(a, y, 3, 5); x.fillStyle = mix("#0c0a24", mix(hc, "#ffffff", .3), f); x.fillRect(a, y, 3, 1);
      }
      if (!this.deep) { this.deep = canvas(4, 68); const z = this.deep.getContext("2d"); z.fillStyle = "#08061a"; for (let y = 0; y < 68; y++) for (let k = 0; k < 4; k++) if (y / 56 > (BAYER[(y & 3) * 4 + k] + .5) / 16) z.fillRect(k, y, 1, 1); } x.save(); x.translate(0, 172); x.fillStyle = x.createPattern(this.deep, "repeat"); x.fillRect(cam, 0, this.v, 68); x.restore();
      const s0 = (this.node(8)[0] + this.node(9)[0]) / 2, s1 = (this.node(10)[0] + this.node(11)[0]) / 2; x.fillStyle = mix("#101a44", "#3a8cc0", clamp(.15 + .5 * Math.max(L[9], L[10]) + .4 * D, 0, 1)); for (let y = 163; y < 208; y++) { const k = y < 196 ? (y - 163) / 33 * 4 : 4 + (y - 196) / 12 * 8; x.fillRect(Math.round(s0 - 4 + k), y, Math.round(s1 - s0 + 8 - k * 2), 1); }
      x.fillStyle = "rgba(180,230,255,.5)"; for (let i = 0; i < 6; i++) x.fillRect(Math.round(lerp(s0, s1 - 8, (i * .21 + t * .0012) % 1)), 163 + i % 2 * 3, 6, 1);
      for (const c of [3, 4, 5]) { const p = this.node(c); x.fillStyle = mix("#0a0818", C[c][2], .12 + .4 * L[c]); for (let i = -11; i <= 11; i++) { const w = Math.round(Math.sqrt(Math.max(0, 1 - i * i / 121)) * 14); x.fillRect(p[0] - w, p[1] - 3 + i, w * 2 + 1, 1); } }
      const ct = this.node(11); for (let i = 0; i < 5; i++) { const hh = 10 + i * 7 % 11, hx = ct[0] - 13 + i * 6; x.fillStyle = mix("#141030", "#7a5a48", .15 + .55 * L[11]); x.fillRect(hx, ct[1] - hh + 3, 5, hh + 4); if (L[11] > .3) { x.fillStyle = "rgba(255,217,102," + L[11] + ")"; x.fillRect(hx + 1 + i % 2, ct[1] - hh + 6, 1, 2); } }
      const sk = this.node(12); x.fillStyle = mix("#2c2c5c", "#ffe8f0", clamp(.15 + .6 * L[12] + .3 * D, 0, 1)); for (const c of [[-9, 4, 6], [0, 3, 8], [9, 4, 6]]) disc(x, sk[0] + c[0], sk[1] + c[1], c[2]);
      for (let i = 0; i < 14; i++) { const tl = Math.min(L[i], L[i + 1]); if (tl < .05) continue; const a = this.node(i), b = this.node(i + 1), n = Math.max(3, Math.floor(Math.hypot(a[0] - b[0], a[1] - b[1]) / 4)); x.fillStyle = "rgba(255,230,140," + .75 * tl + ")"; for (let k = 0; k < n; k++) { const u = (k / n + t * .004) % 1; x.fillRect(Math.round(lerp(a[0], b[0], u)), Math.round(lerp(a[1], b[1], u) - 15 + Math.sin(u * Math.PI) * 4), 1, 1); } }
      const kp = this.node(14); x.fillStyle = "#0c0618"; x.fillRect(kp[0] - 12, kp[1] - 12, 6, 18); x.fillRect(kp[0] + 5, kp[1] - 15, 7, 21); x.fillStyle = "#1a0c30"; for (let i = 0; i < 10; i++) x.fillRect(kp[0] + 8 - (i >> 1), kp[1] - 25 + i, (i >> 1) * 2 + 1, 1);
      const lamp = picture("lamp.png"); if (lamp.ok) for (let i = 0; i < 15; i++) { const p = this.node(i), l = L[i]; if (l < 1) x.drawImage(lamp.im, 0, 0, 16, 24, p[0] - 8, p[1] - 22, 16, 24); if (l > .02) { light(x, p[0], p[1] - 14, 12 + (13 + Math.sin(t * .07 + i * 2) * 1.5) * l, "#ffc860", .6 * l); x.globalAlpha = l; x.drawImage(lamp.im, 16, 0, 16, 24, p[0] - 8, p[1] - 22, 16, 24); x.globalAlpha = 1; } }
      const ep = [kp[0] - 5, kp[1] - 40]; light(x, ep[0], ep[1], 34, "#b440e6", .4 * open); for (let i = 0; i < 7; i++) { const a = t * .02 + i * .9; x.fillStyle = "rgba(41,18,66," + .24 * (1 - D * .6) + ")"; disc(x, ep[0] + Math.cos(a) * 14, ep[1] + Math.sin(a * 1.3) * 5, 9); } eye(x, ep[0], ep[1], 28, open, -.8, 1, D > .6 ? "#9060c8" : "#0c0618");
      const p = this.place(this.at), move = Math.abs(this.sel - this.at) > .002, back = this.sel < this.at; if (move) star(x, p[0], p[1] - 24, 3, 1, t); drawHero(x, hero, move ? HERO.run[(t >> 2) % 6] : 0, p[0] + (move ? 0 : this.sel === 14 ? -20 : 12), p[1] + 1, move && back);
    },
    /* while the page is scrolled past the map, beacon after beacon lights up */
    glide() { const r = map.getBoundingClientRect(), h = innerHeight, k = (h * .74 - r.top) / Math.max(320, h * .74 - Math.max(60, h * .16)), i = Math.round(clamp(k, 0, 1) * 14); if (i !== this.sel) { busy = performance.now() + 700; this.choose(i, true); } },
    choose(i, scroll) { i = clamp(i, 0, 14); const far = Math.abs(i - this.sel) > 2; if (i !== this.sel) { this.sel = i; stop.forEach((e, k) => e.classList.toggle("on", k === i)); prev.disabled = i === 0; next.disabled = i === 14; } if (scroll) stops.scrollTo({ left: stop[i].offsetLeft - (stops.clientWidth - stop[i].offsetWidth) / 2, behavior: still || far ? "auto" : "smooth" }); }
  };
  let busy = 0; part(map, road); prev.disabled = true;
  stops.addEventListener("scroll", () => { if (!road.own || performance.now() < busy) return; const c = stops.scrollLeft + stops.clientWidth / 2; let b = 0, d = 1e9; stop.forEach((e, i) => { const q = Math.abs(e.offsetLeft + e.offsetWidth / 2 - c); if (q < d) { d = q; b = i; } }); road.choose(b); }, { passive: true });
  const jump = i => { road.own = true; busy = performance.now() + 700; road.choose(i, true); };
  for (const e of ["pointerdown", "wheel", "focusin"]) stops.addEventListener(e, ev => { if (e !== "wheel" || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { road.own = true; busy = 0; } }, { passive: true });
  prev.addEventListener("click", () => jump(road.sel - 1)); next.addEventListener("click", () => jump(road.sel + 1));
  stop.forEach((e, i) => { e.addEventListener("click", ev => { if (!ev.target.closest(".link")) jump(i); }); $(".link", e).addEventListener("click", ev => { ev.preventDefault(); launch({ world: i }); }); });
  map.addEventListener("click", e => { const r = map.getBoundingClientRect(), a = (e.clientX - r.left) / road.scale + road.cam, b = (e.clientY - r.top) / road.scale; let n = 0, d = 1e9; for (let i = 0; i < 15; i++) { const p = road.node(i), q = Math.abs(p[0] - a) + Math.abs(p[1] - 8 - b) * .5; if (q < d) { d = q; n = i; } } jump(n); });

  /* ------------------------------------------------ the bosses: a few seconds of every fight, played over and over */
  const tiles = $$(".tiles button"), sceneBox = $("#scene"), fight = $("#fight"), bname = $("#bname"), bhint = $("#bhint"); let boss = tiles.findIndex(b => b.getAttribute("aria-pressed") === "true");
  function meet(i) {
    boss = i; tiles.forEach((q, k) => q.setAttribute("aria-pressed", k === i)); sceneBox.style.backgroundPosition = i % 3 * 50 + "% " + Math.floor(i / 3) * 25 + "%"; bname.textContent = $(".n", tiles[i]).textContent; bhint.textContent = $(".h", tiles[i]).textContent;
    if (still) return; fight.classList.remove("on"); fight.src = "boss" + String(i + 1).padStart(2, "0") + ".mp4"; fight.play().catch(() => {});
  }
  /* a pixel of the fight is a whole number of points of the screen; where no such size fits, the picture is made smaller softly */
  let span = 0; function arena() {
    if (innerWidth === span && "ontouchstart" in window) return; span = innerWidth;      // the address line of a phone comes and goes: nothing moves
    const d = dots(), W = document.documentElement.clientWidth, box = sceneBox.parentNode, T = box.clientWidth, s = sceneBox.style, w = k => 288 * k / d, one = !matchMedia("(min-width:1000px)").matches; let k;
    if (matchMedia("(min-width:1240px) and (min-height:760px)").matches) k = Math.floor(3 * d + .01); else if (!one) k = Math.ceil(540 * d / 288 - .01); else { const up = Math.ceil(W * d / 288 - .01); k = w(up) <= W * (window.CSS && CSS.supports("overflow-x", "clip") ? 1.085 : 1) ? up : w(up - 1) >= Math.min(W * .96, T * .93) ? up - 1 : 0; const high = Math.floor(innerHeight * .98 * d / 176); if ((k || up) > high) k = Math.max(1, high); }
    s.width = k ? w(k) + "px" : ""; s.marginInline = !k ? "" : one ? Math.round((W * d - 288 * k) / 2) / d - box.getBoundingClientRect().left + "px" : "0"; sceneBox.classList.toggle("soft", !k);
  }
  arena(); addEventListener("resize", arena);
  fight.addEventListener("playing", () => fight.classList.add("on")); tiles.forEach((b, i) => b.addEventListener("click", () => { meet(i); effect("select"); dj(true); }));
  let met = false; new IntersectionObserver(e => { if (e[0].isIntersecting) { if (!met) { met = true; meet(boss); } else if (!still) fight.play().catch(() => {}); } else fight.pause(); }, { rootMargin: "120px 0px" }).observe(sceneBox);

  /* ------------------------------------------------ 340 heroes: a menu of pages, as in the shop of the game. A page is a canvas with the heroes and a grid of buttons over it */
  const box = $("#menu"), leaves = $("#leaves"), chosen = $("#chosen"), hx = chosen.getContext("2d", { alpha: false }), hname = $("#hname"), hkind = $("#hkind"), hset = $("#hset"), seek = $("#seek"), nobody = $("#nobody"), pager = $("#pager"), leafAt = $("#leaf"), folio = $("#folio"), flips = $$(".flip"), column = ["en", "ru", "uk", "es", "pt"].indexOf(lang);
  let names340 = null; const book = () => names340 || (names340 = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "heroes.js"; s.onload = ok; s.onerror = () => { names340 = null; s.remove(); no(); }; document.body.append(s); }));      // the names of the heroes, once for everybody
  const ROW = 34, OWN = 250, plain = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const menu = {
    t: 0, who: 0, hop: 0, ready: false, kind: "all", word: "", list: [], page: 0, count: 1, x: 0, w: 1, goal: 0, sent: -1e9, sheets: [],
    fit() {
      if (innerWidth === this.seen && "ontouchstart" in window) return; this.seen = innerWidth;      // the keyboard or the address line of a phone: nothing changes
      const d = dots(), k = this.k = Math.max(1, innerWidth >= 700 ? Math.round(2.5 * d) : d > 1.9 && d < 2.2 ? 3 : Math.ceil(1.6 * d)), first = this.list[this.page * this.per]; this.w = leaves.clientWidth; this.W = Math.ceil(this.w * d / k); this.fits = Math.max(3, Math.floor(this.W / 29)); this.rows = innerWidth < 700 ? clamp(Math.floor((innerHeight - 404) * d / k / ROW), 4, 6) : innerHeight < 480 ? 3 : 5;      // on a phone the hero, the filters and the page are seen together
      leaves.style.height = this.rows * ROW * k / d + "px";
      chosen.style.width = chosen.style.height = ""; const q = Math.round((innerWidth < 1000 ? 4 : 10) * d); shape(chosen, chosen.width = Math.floor(chosen.clientWidth * d / q), chosen.height = Math.floor(chosen.clientHeight * d / q), q); hx.imageSmoothingEnabled = false; if (this.ready) this.build(first);
    },
    wake() {
      const again = () => { if (this.ready) this.floor = this.ground(); this.all = this.dirty = true; }; picture("heroes.webp").wait.then(again); picture("w15.webp").wait.then(again);
      book().then(() => { const words = (h, c) => plain([HEROES.names[h][c], ...(h < OWN ? [] : [HEROES.titles[h - OWN][c], HEROES.sets[Math.floor((h - OWN) / 3)][c]])].join(" ")); this.hay = [0, 1, 2, 3, 4].map(c => HEROES.names.map((_, h) => words(h, c))); this.ready = true; this.sift(); }).catch(() => {});
    },
    /* who is shown: one of the three kinds, and those whose name, title or collection has the word in it */
    sift() {
      const w = this.word = plain(seek.value.trim()), all = HEROES.order, look = (l, cs) => { const has = l.filter(h => cs.some(c => this.hay[c][h].includes(w))), first = h => cs.some(c => this.hay[c][h].startsWith(w)); return [...has.filter(first), ...has.filter(h => !first(h))]; };
      let l = all.filter(h => this.kind === "all" || h < OWN === (this.kind === "coins")); if (w) { l = look(l, [column]); if (!l.length) { l = look(all, [column]); if (!l.length) l = look(all, [0, 1, 2, 3, 4]); if (l.length) { this.kind = "all"; $("[name=kind]").checked = true; } } } this.list = l; this.build();
    },
    /* the pages of the list; those of a collection stand together on their own piece of ground */
    build(keep) {
      const { W, k, rows } = this, sets = this.sets = this.kind === "sets" && !this.word, cols = this.cols = sets ? this.fits - this.fits % 3 : this.fits, per = this.per = cols * rows, n = this.count = Math.max(1, Math.ceil(this.list.length / per)), css = "width:" + W * k / dots() + "px;height:" + rows * ROW * k / dots() + "px"; this.floor = this.ground();
      leaves.innerHTML = Array.from({ length: n }, (_, p) => '<div class="leaf"><canvas class="px-canvas" width="' + W + '" height="' + rows * ROW + '" style="' + css + '"></canvas><div class="cells" style="' + css + ";grid-template:repeat(" + rows + ",1fr)/repeat(" + cols + ',1fr)">' + this.list.slice(p * per, p * per + per).map(h => '<button type="button" tabindex="-1" data-n="' + h + '" aria-pressed="' + (h === this.who) + '" aria-label="' + HEROES.names[h][column].replace(/"/g, "&quot;") + '"></button>').join("") + "</div></div>").join("");
      this.sheets = $$("canvas", leaves).map(c => { const x = c.getContext("2d", { alpha: false }); x.imageSmoothingEnabled = false; return x; }); nobody.hidden = this.list.length > 0; pager.classList.toggle("one", n === 1); leafAt.max = n; const b = this.button(this.who) || $("button", leaves); if (b) b.tabIndex = 0;
      this.turn(Math.floor(Math.max(0, this.list.indexOf(keep === undefined ? this.who : keep)) / per), true); this.all = this.dirty = true;
    },
    button(h) { return $('[data-n="' + h + '"]', leaves); },
    turn(p, now) { this.goal = p = clamp(p, 0, this.count - 1); this.sent = performance.now(); leaves.scrollTo({ left: p * this.w, behavior: now || still ? "instant" : "smooth" }); if (now) { this.x = p * this.w; this.mark(p); } },
    mark(p) { this.page = p = clamp(p, 0, this.count - 1); leafAt.value = p + 1; leafAt.setAttribute("aria-valuetext", folio.textContent = p + 1 + " / " + this.count); flips[0].disabled = p === 0; flips[1].disabled = p === this.count - 1; },
    choose(h, go) {
      const a = this.button(this.who), b = this.button(h), l = h - OWN; this.who = h; this.hop = 26; this.dirty = true; if (a) { a.setAttribute("aria-pressed", "false"); a.tabIndex = -1; } if (b) { b.setAttribute("aria-pressed", "true"); b.tabIndex = 0; } effect("select", true);
      const name = hname.textContent = HEROES.names[h][column]; hname.style.setProperty("--long", Math.max(...name.replace(/-/g, "- ").split(" ").map(q => q.length))); hkind.textContent = h < 2 ? box.dataset.first : l < 0 ? box.dataset.coins : HEROES.titles[l][column]; hset.textContent = l < 0 ? "" : box.dataset.set.replace("*", HEROES.sets[Math.floor(l / 3)][column]); if (go) { const i = this.list.indexOf(h); if (i >= 0 && Math.floor(i / this.per) !== this.page) this.turn(Math.floor(i / this.per)); }
    },
    ground() {
      const { W, rows, cols, sets } = this, f = canvas(W, rows * ROW), c = f.getContext("2d"), brick = picture("w15.webp"), wide = W / cols * 3;
      for (let r = 0; r < rows; r++) { const y = r * ROW + 26; c.fillStyle = r % 2 ? "#1c0f3f" : "#221349"; c.fillRect(0, y - 26, W, ROW); for (let j = 0; j < (sets ? cols / 3 : 1); j++) { const a = sets ? Math.round(j * wide) + 3 : 0, b = sets ? Math.round((j + 1) * wide) - 3 : W; c.fillStyle = "#5a3a9a"; c.fillRect(a, y, b - a, 8); if (brick.ok) for (let x = a; x < b; x += 16) { const n = Math.min(16, b - x); c.drawImage(brick.im, 32, 192, n, 8, x, y, n, 8); } } } return f;
    },
    step() { if (!still) this.t++; if (this.hop > 0) this.hop--; },
    /* only the pages in sight are drawn; all of them once when they are new */
    draw() { this.show(); if (!this.ready) return; const a = this.all ? 0 : Math.max(0, Math.floor((this.x + 1) / this.w)), b = this.all ? this.count - 1 : Math.min(this.count - 1, Math.floor((this.x + this.w - 1) / this.w)); for (let p = a; p <= b; p++) this.sheet(p); this.all = false; },
    sheet(p) {
      const c = this.sheets[p], { W, cols, per, t } = this; c.drawImage(this.floor, 0, 0);
      for (let i = 0; i < per; i++) {
        const h = this.list[p * per + i]; if (h === undefined) break; const x = Math.round((i % cols + .5) * W / cols), y = Math.floor(i / cols) * ROW + 26, q = (t + h * 97) % 900; let up = 0, f = 0;
        if (h === this.who) { up = Math.sin(this.hop / 26 * Math.PI) * 7; f = still ? 0 : HERO.run[(t >> 2) % 6]; light(c, x, y - 9, 19, "#ffd06a", .75); c.fillStyle = "#ffc94a"; c.fillRect(x - 11, y, 22, 2); if (h < OWN && up < 1) { const u = y - 24 - (still ? 0 : Math.round(Math.abs(Math.sin(t * .09)))); c.fillStyle = "#fff6d8"; c.fillRect(x - 3, u, 6, 1); c.fillRect(x - 2, u + 1, 4, 1); c.fillRect(x - 1, u + 2, 2, 1); } }
        else if (!still) { if (q < 22) up = Math.sin(q / 22 * Math.PI) * 5; else if (q > 400 && q < 460) f = HERO.run[(t >> 2) % 6]; }
        up = Math.round(up); drawHero(c, h, up > 1 ? HERO.jump : f, x, y + 1 - up);
      }
    },
    /* the chosen one, big: he runs over the ground of the last world, a legendary one in gold sparks */
    show() {
      const c = hx, w = chosen.width, h = chosen.height, y = h - 8, m = w >> 1, t = this.t, gold = this.who >= OWN, brick = picture("w15.webp"), up = Math.round(Math.sin(this.hop / 26 * Math.PI) * 5); c.fillStyle = "#170c35"; c.fillRect(0, 0, w, h); light(c, m, y - 9, w * .7, gold ? "#ffb83a" : "#8f6cff", gold ? .75 : .6);
      if (brick.ok) for (let x = -(Math.floor(t * 1.1) % 16); x < w; x += 16) c.drawImage(brick.im, 32, 192, 16, 8, x, y, 16, 8);
      for (let i = 0; gold && i < 9; i++) { const u = (t * .006 + i * .111) % 1; c.fillStyle = "rgba(255,232,150," + Math.sin(u * Math.PI) + ")"; c.fillRect(Math.round(m + Math.sin(i * 2.4 + u * 4) * (9 + i % 4 * 2)), Math.round(y - 2 - u * 24), 1, 1); }
      drawHero(c, this.who, up > 1 ? HERO.jump : still ? 0 : HERO.run[(t >> 2) % 6], m, y + 1 - up);
    }
  };
  part(box, menu);
  leaves.addEventListener("scroll", () => { menu.x = leaves.scrollLeft; const p = Math.round(menu.x / menu.w); if (p !== menu.page) menu.mark(p); }, { passive: true });
  leaves.addEventListener("click", e => { const b = e.target.closest("button"); if (b) menu.choose(+b.dataset.n); });
  leaves.addEventListener("keydown", e => { const i = menu.list.indexOf(menu.who), to = { ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - menu.cols, ArrowDown: i + menu.cols, PageUp: i - menu.per, PageDown: i + menu.per, Home: 0, End: menu.list.length - 1 }[e.key]; if (to === undefined || !menu.list.length) return; e.preventDefault(); menu.choose(menu.list[clamp(to, 0, menu.list.length - 1)], true); menu.button(menu.who).focus({ preventScroll: true }); });
  flips.forEach((b, i) => b.addEventListener("click", () => menu.turn((performance.now() - menu.sent < 700 ? menu.goal : menu.page) + (i ? 1 : -1))));
  leafAt.addEventListener("input", () => menu.turn(leafAt.value - 1, true));
  for (const r of $$("[name=kind]")) r.addEventListener("change", () => { menu.kind = r.value; if (menu.ready) menu.sift(); effect("select", true); });
  seek.addEventListener("input", () => { if (menu.ready) menu.sift(); });
  seek.addEventListener("keydown", e => { if (e.key === "Enter" && menu.list.length) { menu.choose(menu.list[0], true); seek.blur(); } });
  $("#dice").addEventListener("click", () => { if (!menu.ready) return; if (menu.list.length < 2) { seek.value = ""; menu.sift(); } let h; do h = menu.list[Math.floor(Math.random() * menu.list.length)]; while (h === menu.who); menu.choose(h, true); });
  $("#use").addEventListener("click", () => { hero = stage.hero = menu.who; launch(); });

  /* the touch controls of the game, scripts/touch_hud.gd: the same icons, colours, sizes and places on a screen of 533 x 240 */
  const SIGN = { jump: ["M0 .62V-.42M0-.62L-.46-.16M0-.62L.46-.16"], run: ["M-.16-.5L.24 0L-.16 .5M.28-.5L.68 0L.28 .5", "M-.78-.3H-.4M-.86 0H-.24M-.78 .3H-.4"], pause: ["M-.3-.5V.5M.3-.5V.5"], left: ["M.28-.56L-.3 0L.28 .56"], right: ["M-.28-.56L.3 0L-.28 .56"] };
  const sign = n => '<svg viewBox="-1 -1 2 2" aria-hidden="true"><path d="' + SIGN[n][0] + '"/>' + (SIGN[n][1] ? '<path class="thin" d="' + SIGN[n][1] + '"/>' : "") + "</svg>";
  class Controls {
    constructor(phone, words) {
      this.k = 1; this.own = {}; this.box = document.createElement("div"); this.box.className = "hud"; this.at = {}; const inside = { stick: '<i class="knob"></i>' + sign("left") + sign("right") + '<i class="arr l">' + sign("left") + '</i><i class="arr r">' + sign("right") + "</i>", jump: sign("jump"), run: sign("run"), pause: sign("pause") };
      for (const id of ["stick", "jump", "run", "pause"]) { const b = this[id] = document.createElement(words ? "button" : "span"); b.className = "ctl " + id; b.innerHTML = inside[id]; if (words) { b.type = "button"; b.setAttribute("aria-label", words[id]); } this.box.append(b); }
      if (!words) this.box.setAttribute("aria-hidden", "true"); phone.append(this.box); this.lay();
    }
    size(id) { return { stick: 26, jump: 16, run: 15, pause: 9 }[id] * this.k; }
    usual(id) { const j = this.size("jump"), f = this.size("run"), s = this.size("stick"); return id === "stick" ? [14 + s, 220 - s] : id === "jump" ? [523 - j, 212 - j] : id === "run" ? [523 - j * 2 - f - 5, 223 - f] : [530 - this.size("pause"), 30 + this.size("pause")]; }
    place(id, p) { const r = this.size(id), top = id === "pause" ? r + 2 : 40 + r * .6; return [clamp(p[0], r, 533 - r), clamp(p[1], top, 240 - r * .6)]; }
    lay() { this.box.style.setProperty("--k", this.k); for (const id of ["stick", "jump", "run", "pause"]) { const p = this.at[id] = this.place(id, this.own[id] || this.usual(id)); this[id].style.left = p[0] / 5.33 + "%"; this[id].style.top = p[1] / 2.4 + "%"; } }
    press(id, on) { if (this[id].on !== on) { this[id].on = on; this[id].classList.toggle("on", on); } }
  }

  /* the screen of a phone on the page: a game pixel is a whole number of points of the real screen */
  const glass = (s, cv) => { cv.style.width = cv.style.height = ""; const w = cv.clientWidth * dots(), k = Math.max(1, Math.round(w / 340)), n = Math.max(200, Math.floor(w / k + .01)), h = Math.round(n * .45); s.size(n, h); shape(cv, n, h, k); };

  /* ------------------------------------------------ two phones, one level */
  const A = $("#phoneA"), B = $("#phoneB"), pair = new Run(GAME.maps, GAME.foes), both = new Hand(pair), one = new Stage(A, GAME), two = new Stage(B, GAME), LATE = 34;
  const duo = {
    list: [6, 9, 13, 14, 5], n: 0, trail: [], begun: false, padA: new Controls(A.parentNode), padB: new Controls(B.parentNode),
    fit() { glass(one, A); glass(two, B); if (this.begun) { one.follow(pair, true); two.follow(pair, true); } },
    wake() { this.load(); },
    load() { const i = this.list[this.n % this.list.length]; Promise.all([one.ready(i), two.ready(i)]).then(() => { if (this.begun) { one.melt(); two.melt(); } both.load(i); this.trail = []; this.begun = true; one.follow(pair, true); two.follow(pair, true); this.dirty = true; for (let q = 0; still && q < 200; q++) this.step(true); }); },
    step(force) {
      if (!this.begun || (still && !force)) return; const j = both.next();
      pair.step(j, e => { both.told(e); if (e === "next") { this.n++; this.begun = false; setTimeout(() => { this.begun = true; this.load(); }, 0); } });
      const s = pair.s; this.trail.push({ x: s.x, y: s.y, og: s.og, vx: s.vx, j, gone: pair.state === "door" }); if (this.trail.length > 400) this.trail.shift();
      one.tick(pair); const me = this.her(); two.tick({ m: pair.m, gap: pair.gap, s: me, world: pair.world });
    },
    her() { const k = this.trail.length - LATE; return k >= 0 ? this.trail[k] : { x: Math.max(6, 34 - (LATE - this.trail.length) * .8), y: this.trail.length ? this.trail[0].y : pair.s.y, og: true, vx: 1 }; },
    draw() {
      if (!this.begun) return; const n = this.her(), girl = (c, cx, cy) => { if (!n.gone) drawHero(c, 1, n.og ? HERO.run[Math.floor(n.x / 8) % 6] : HERO.jump, n.x + 6 - cx, n.y + 16 + cy); };
      one.draw(pair, girl); two.draw(pair, girl); const l = this.trail[this.trail.length - 1] || {}; this.padA.press("jump", !!l.j); this.padA.press("stick", pair.state === "run"); this.padB.press("jump", !!n.j); this.padB.press("stick", !n.gone);
    }
  };
  part($(".phones"), duo);

  /* ------------------------------------------------ the phone of the visitor: the buttons can be pressed, carried to another place and made bigger, as in the settings of the game */
  const mine = $("#mine"), solo = new Run(GAME.maps, GAME.foes), thumb = new Hand(solo), C = $("#phoneC"), glassy = new Stage(C, GAME), pad = new Controls(mine, mine.dataset), big = $("#big"), bigNow = $("#bigNow"), tidy = $("#tidy");
  const own = {
    list: [5, 13, 3, 6, 11], n: 0, begun: false, speed: 1, rest: 0,
    fit() { glass(glassy, C); if (this.begun) glassy.follow(solo, true); }, wake() { this.load(); },
    load() { const i = this.list[this.n % this.list.length]; glassy.ready(i).then(() => { if (this.begun) glassy.melt(); thumb.load(i); this.begun = true; glassy.follow(solo, true); this.dirty = true; for (let q = 0; still && q < 160; q++) this.step(true); }); },
    step(force) {
      if (!this.begun || (still && !force && !this.play)) return; this.rest += this.speed; if (this.rest < 1) return; this.rest -= 1; const j = thumb.next();
      solo.step(j, e => { thumb.told(e); if (thumb.held || performance.now() - thumb.touched < 5000) effect(e, true); if (e === "next") { this.n++; this.begun = false; setTimeout(() => { this.begun = true; this.load(); }, 0); } }); glassy.tick(solo); this.j = j;
    },
    draw() { if (!this.begun) return; glassy.draw(solo); pad.press("jump", !!this.j); pad.press("stick", solo.state === "run"); }
  };
  pad.k = big.value / 100; pad.lay(); part(mine, own);
  for (const id of ["stick", "jump", "run", "pause"]) {
    const b = pad[id]; let from = null, moved = false;
    b.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, p: pad.at[id] }; moved = false; b.classList.add("sel"); if (id === "jump") { own.play = true; thumb.press(); } });
    b.addEventListener("pointermove", e => {
      if (!from) return; const w = mine.firstElementChild.getBoundingClientRect(), dx = (e.clientX - from.x) * 533 / w.width, dy = (e.clientY - from.y) * 240 / w.height; if (!moved && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 7) return;
      moved = true; thumb.lift(); pad.own[id] = pad.place(id, [from.p[0] + dx, from.p[1] + dy]); pad.lay(); mine.classList.add("moved");
    });
    const end = () => { from = null; b.classList.remove("sel"); if (id === "jump") thumb.lift(); if (moved) effect("select", true); }; b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
    b.addEventListener("keydown", e => { const v = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (v) { e.preventDefault(); pad.own[id] = pad.place(id, [pad.at[id][0] + v[0], pad.at[id][1] + v[1]]); pad.lay(); mine.classList.add("moved"); } else if (id === "jump" && (e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); own.play = true; thumb.press(); } });
    b.addEventListener("keyup", () => { if (id === "jump") thumb.lift(); }); b.addEventListener("contextmenu", e => e.preventDefault());
  }
  // the first time the phone is seen, one button moves a little by itself: it can be carried
  const glance = new IntersectionObserver(e => { if (!e[0].isIntersecting) return; glance.disconnect(); setTimeout(() => { if (!mine.classList.contains("moved")) mine.classList.add("nudge"); }, 700); }, { threshold: .9 }); glance.observe(mine);
  big.addEventListener("input", () => { pad.k = big.value / 100; bigNow.textContent = big.value; pad.lay(); });
  tidy.addEventListener("click", () => { pad.own = {}; big.value = big.defaultValue; pad.k = big.value / 100; bigNow.textContent = big.value; pad.lay(); mine.classList.remove("moved"); effect("select", true); });
  for (const r of $$("[name=ctype]")) r.addEventListener("change", () => { pad.box.classList.toggle("arrows", r.value === "arrows"); effect("select", true); });
  for (const r of $$("[name=speed]")) r.addEventListener("change", () => { own.speed = r.value / 100; effect("select", true); });

  /* ------------------------------------------------ the hill of the first beacon: _hill, _tower. It is night here too; when the visitor comes, the spark flies into the lantern, and
     the hill gets its colours back. The other fourteen stand dark on the mountains */
  const hill = $("#hill"), dx = hill.getContext("2d", { alpha: false });
  part($("#dawn"), {
    t: 0, go: still ? 999 : -1, sparks: [],
    fit() {
      const d = dots(), b = $("#dawn"), w = b.clientWidth, k = Math.max(1, w < 700 ? Math.ceil(1.3 * d) : Math.round((w > 1300 ? 3 : 2) * d)); this.w = hill.width = Math.ceil(w * d / k); this.h = hill.height = Math.ceil(b.clientHeight * d / k); shape(hill, this.w, this.h, k); dx.imageSmoothingEnabled = false; this.z = k / d; this.g = this.h - 44; this.m = Math.round(this.w / 2);
      this.dark = this.scenery(0); this.lit = this.scenery(1); this.mask = canvas(this.w, this.h); this.stone = this.stone || [this.tower("#5b60ac"), this.tower("#ffffff")]; this.beam = this.ray(Math.min(300, Math.round(this.w * .62)));
    },
    /* what does not move; k: 0 in the dark, 1 in the light of the beacon */
    scenery(on) {
      const { w, h, g, m } = this, C = canvas(w, h), c = C.getContext("2d"), bx = m - 26, low = (g + 6) / h, col = (a, b) => on ? b : a;
      c.drawImage(skyPicture(w, h, on ? [[0, "#4a2257"], [low * .4, "#321a55"], [low * .66, "#44245f"], [low * .82, "#7d3c69"], [low * .93, "#c96a66"], [low, "#f2a878"], [1, "#f2a878"]] : [[0, "#4a2257"], [low * .34, "#29144a"], [low * .7, "#1f1244"], [low, "#3a2566"], [1, "#3a2566"]], 34), 0, 0);
      for (let i = 0; i < w * h / 2600; i++) { const x = chance(i) * w | 0, y = chance(i + .5) * g * .56 + g * .1 | 0; c.fillStyle = i % 5 ? "rgba(214,196,255,.4)" : "rgba(255,244,220,.75)"; c.fillRect(x, y, 1, 1); }
      const ridge = Array(w).fill(g + 14); for (const [tone, gap, top, high, off] of [[col("#25153f", "#3b1f56"), 66, 16, 23, 14], [col("#180d2e", "#241240"), 88, -4, 17, 40]]) { c.fillStyle = tone; for (let i = -Math.ceil(w / gap / 2) - 1; i <= w / gap / 2 + 1; i++) { const a = m + i * gap + off, hh = 14 + top + (i + 30) * 37 % high; for (let y = g - hh; y < g + 14; y++) { const s = Math.round((y - g + hh) / (14 + hh) * (gap * .76)); c.fillRect(a - s, y, s * 2 + 1, 1); for (const q of [a - s, a + s]) if (q >= 0 && q < w) ridge[q] = Math.min(ridge[q], y); } } c.fillRect(0, g + 12, w, h); }
      const left = bx - 22, right = w - bx - 22, n = Math.round(14 * left / (left + right));
      for (let i = 0; i < 14; i++) { const x = Math.round(i < n ? (i + .5) * left / n : bx + 22 + (i - n + .5) * right / (14 - n)) + (i * 5 % 7 - 3), y = Math.max(...ridge.slice(x - 3, x + 4)); c.fillStyle = col("#0e0720", "#150a2b"); c.fillRect(x - 2, y - 10, 4, 12); c.fillRect(x - 3, y - 2, 6, 4); c.fillRect(x - 3, y - 11, 6, 1); c.fillRect(x - 2, y - 15, 4, 4); c.fillRect(x - 1, y - 16, 2, 1); c.fillStyle = col("#3a2a60", "#7a5690"); c.fillRect(x < bx ? x + 1 : x - 2, y - 10, 1, 9); c.fillStyle = col("#2a1c4a", "#3f2a60"); c.fillRect(x - 1, y - 14, 2, 2); }
      for (let x = 0; x < w; x += 4) {
        const y = this.ground(x), k = on * clamp(1.15 - Math.abs(x - bx) / 190, 0, 1); c.fillStyle = mix("#0e211f", "#1c4a2a", k * .8); c.fillRect(x, y, 4, h - y); c.fillStyle = mix(col("#143034", "#1a4038"), "#4cb048", k); c.fillRect(x, y, 4, 7); c.fillStyle = mix(col("#1f464a", "#2c5c50"), "#96e07e", k); c.fillRect(x, y, 4, 1);
        if ((x >> 2) % 5 === 0) c.fillRect(x, y - 2, 1, 2); if ((x >> 2) % 17 === 3) { c.fillStyle = mix("#5d4670", "#ffd0e0", k); c.fillRect(x, y - 3, 2, 2); }
      }
      // under the grass it gets dark, dot by dot: the footer begins there
      c.fillStyle = "#0e211f"; for (let y = g + 8; y < h; y++) for (let q = 0; q < 4; q++) if ((y - g - 8) / 34 > (BAYER[(y & 3) * 4 + q] + .5) / 16) for (let x = q; x < w; x += 4) if (y > this.ground(x) + 7) c.fillRect(x, y, 1, 1);
      return C;
    },
    tower(tint) {
      const T = canvas(28, 84), c = T.getContext("2d"), box = (x, y, bw, bh, col) => { c.fillStyle = tint === "#ffffff" ? col : inkOf(tint)(col); c.fillRect(14 + x, 84 + y, bw, bh); };
      for (let r = 0; r < 9; r++) { const ww = Math.round(18 - r * .6), y = -6 - r * 6, a = Math.round(-ww / 2); box(a, y, ww, 6, r % 2 ? "#a8947f" : "#bba68e"); box(a, y, 3, 6, "#d8c6aa"); box(a + ww - 3, y, 3, 6, "#7d6a62"); box(a + 3, y + 5, ww - 6, 1, "#8d7a6b"); }
      box(-3, -10, 6, 10, "#3a2418"); box(-2, -9, 2, 9, "#6a4428"); box(-1, -34, 3, 5, tint === "#ffffff" ? "#ffd870" : "#4a4060"); box(-10, -57, 20, 3, "#7a6456"); box(-8, -70, 1, 13, "#584838"); box(7, -70, 1, 13, "#584838"); for (let i = 0; i < 12; i++) { box(-i, -82 + i, i * 2 + 1, 1, "#b83828"); box(-i, -82 + i, i + 1, 1, "#d8553a"); } return T;
    },
    /* the beam of the lantern, long and getting wider; drawn once and made shorter as the light turns away */
    ray(n) {
      const T = canvas(n, 60), c = T.getContext("2d"), im = c.createImageData(n, 60), d = im.data;
      for (let x = 6; x < n; x++) { const wide = 1.5 + x * .1, far = 1 - x / n; for (let y = 0; y < 60; y++) { const q = 1 - Math.abs(y - 29.5) / wide; if (q <= 0) continue; const a = Math.min(1, q * 1.7) * far * 9, o = (y * n + x) * 4, k = Math.floor(a) + (a % 1 > (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16 ? 1 : 0); d[o] = 255; d[o + 1] = 216; d[o + 2] = 138; d[o + 3] = k * 12; } }
      c.putImageData(im, 0, 0); return T;
    },
    ground(x) { return Math.round(this.g + Math.pow(Math.max(0, Math.abs(x - this.m) / 170 - .62), 1.6) * 60); },
    /* where the spark is on its way from the words down to the lantern */
    way(u) { const x1 = this.m - 26, y1 = this.g - 63, x0 = Math.max(12, x1 - 96), y0 = Math.max(20, y1 - 190), e = u * u * (3 - 2 * u); return [x0 + (x1 - x0) * e + Math.sin(u * 9) * 16 * (1 - u), y0 + (y1 - y0) * u + Math.sin(u * 6.283) * 12]; },
    step() {
      if (still) return; this.t++;
      if (this.go < 0) { if (this.t % 6 === 0 && hill.getBoundingClientRect().bottom - 107 * this.z < innerHeight * .82) { this.go = 0; effect("whistle", true); } } else this.go++;
      if (this.go >= 0 && this.go < 84) { const p = this.way(this.go / 84); this.sparks.push({ x: p[0], y: p[1], vx: Math.random() * .6 - .3, vy: Math.random() * .4 - .1, t: 0, n: 26 + Math.random() * 20 }); }
      if (this.go === 84) { effect("lit", true); for (let i = 0; i < 44; i++) { const a = i * .571, v = .6 + i % 5 * .42; this.sparks.push({ x: this.m - 26, y: this.g - 63, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .5, t: 0, n: 40 + i % 7 * 7 }); } }
      for (const q of this.sparks) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += .018; } this.sparks = this.sparks.filter(q => q.t < q.n);
    },
    draw() {
      const c = dx, { t, g, m, w, h } = this, bx = m - 26, on = ease((this.go - 84) / 70);
      if (on < 1) c.drawImage(this.dark, 0, 0);
      if (on >= 1) c.drawImage(this.lit, 0, 0); else if (on > 0) { const z = this.mask.getContext("2d"), r = on * Math.hypot(w, h) * 1.1, q = z.createRadialGradient(bx, g - 63, r * .5, bx, g - 63, r + 1); q.addColorStop(0, "#000"); q.addColorStop(1, "rgba(0,0,0,0)"); z.globalCompositeOperation = "copy"; z.drawImage(this.lit, 0, 0); z.globalCompositeOperation = "destination-in"; z.fillStyle = q; z.fillRect(0, 0, w, h); c.drawImage(this.mask, 0, 0); }
      if (on > 0) { light(c, bx, g - 63, (150 + Math.sin(t * .09) * 4) * on, "#ffa040", .55 * on); light(c, bx, g - 63, (62 + Math.sin(t * .13) * 3) * on, "#ffc860", .5 * on); }
      const turn = Math.cos((this.go - 84) * .019), flash = still ? 0 : Math.pow(1 - Math.abs(turn), 3) * on;
      if (on > 0) { const n = Math.round(this.beam.width * Math.abs(turn) * on); c.save(); c.globalCompositeOperation = "lighter"; c.translate(bx, 0); if (turn < 0) c.scale(-1, 1); if (n > 8) c.drawImage(this.beam, 0, g - 93, n, 60); c.restore(); }
      if (on < 1) c.drawImage(this.stone[0], bx - 14, g - 84); if (on > 0) { c.globalAlpha = on; c.drawImage(this.stone[1], bx - 14, g - 84); c.globalAlpha = 1; light(c, bx, g - 63, 30 + 40 * flash, "#ffd880", (.45 + .4 * flash) * on); star(c, bx, g - 63, (4 + 7 * flash) * on, on, t); }
      for (const q of this.sparks) { c.fillStyle = "rgba(255," + (q.t % 7 < 4 ? "224,138," : "170,84,") + (1 - q.t / q.n) + ")"; c.fillRect(Math.round(q.x), Math.round(q.y), q.n > 44 ? 2 : 1, q.n > 44 ? 2 : 1); }
      if (this.go >= 0 && this.go < 84) { const p = this.way(this.go / 84); star(c, p[0], p[1], 4, 1, t); }
      if (on > 0) for (let i = 0; i < 9; i++) { const u = (t * .004 + i * .111) % 1, a = i * 2.4; c.fillStyle = "rgba(255,214,120," + .8 * on * Math.sin(u * Math.PI) + ")"; c.fillRect(Math.round(bx + Math.sin(a + u * 3) * (14 + i * 5)), Math.round(g - 20 - u * 92), 1, 1); }
      const hop = k => (on > .3 && Math.floor(t / 57) % 3 === k ? Math.max(0, Math.sin(t * .11 + k * 2)) * 7 : 0), who = this.who || (this.who = canvas(26, 22)), x = who.getContext("2d");
      for (const k of [0, 1]) { const up = hop(k); x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, 26, 22); drawHero(x, k, up > 1 ? HERO.jump : 0, 13, 22, true); if (on < 1) { x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(18,10,44," + .56 * (1 - on) + ")"; x.fillRect(0, 0, 26, 22); } c.drawImage(who, bx + 21 + k * 20, Math.round(g + 1 - up) - 22); }
    }
  });

  const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); e.target.classList.add("near"); const v = $("video[data-poster]", e.target); if (v) v.poster = v.dataset.poster; } }, { rootMargin: "700px 0px" }); near.observe($("#bosses")); near.observe($("#trailer"));

  /* ------------------------------------------------ the trailer, the language, the button that waits below */
  const screen = $(".screen"), film = $("video"); let waits = false; const roll = () => { screen.classList.add("on"); film.controls = true; film.play().catch(() => {}); };
  $(".play").addEventListener("click", roll); film.addEventListener("play", () => { screen.classList.add("on"); film.controls = true; if (loud) air.suspend(); if (playing) { waits = true; pause(true); } });
  for (const e of ["pause", "ended"]) film.addEventListener(e, () => { if (loud) air.resume(); if (waits) { waits = false; pause(false); } });
  $("[data-play]").addEventListener("click", roll);
  film.addEventListener("error", () => { $("#trailer").hidden = true; });
  for (const a of $$("[data-lang]")) a.addEventListener("click", e => {
    try { localStorage.setItem("lang", a.dataset.lang); if (e.ctrlKey || e.metaKey || e.shiftKey) return; sessionStorage.setItem("lang", a.dataset.lang); } catch (x) { return; /* the choice is simply not kept */ }
    e.preventDefault(); location.replace(a.href);      // (no step back to the same address in another language)
  });
  /* the way to a part of the page leaves nothing in the address */
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return; const to = document.getElementById(a.hash.slice(1)); if (!to) return;
    e.preventDefault(); to.scrollIntoView(); if (!to.hasAttribute("tabindex")) { to.tabIndex = -1; to.style.outline = "none"; to.addEventListener("blur", () => { to.removeAttribute("tabindex"); to.style.outline = ""; }, { once: true }); } to.focus({ preventScroll: true });
  });
  /* the holidays and their promo codes: fest.js */
  Fest({ $, lang, still, dots, shape, effect, book });
  const float = $(".float"); new IntersectionObserver(e => float.classList.toggle("on", !e[0].isIntersecting)).observe(first);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { scene.fit(); scene.dirty = true; });
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
})();
