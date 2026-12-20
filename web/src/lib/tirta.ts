// Mesin animasi Tirta, maskot EcoSense. Setiap bagian tubuh digerakkan pegas,
// jadi pergantian suasana selalu punya ancang-ancang, pantulan, dan susulan.
export type Mood = "halo" | "senang" | "waspada" | "meluap" | "keruh" | "asam" | "tidur"
export type Tirta = { set(mood: Mood, level: number): void; start(): void; stop(): void; poke(): void; destroy(): void }

const RIM = "#1790e0", LID = "#8fd4fa", INK = "#1b3550"
const LIGHT: Record<Mood, string> = { halo: "#58cc02", senang: "#58cc02", waspada: "#ffb020", meluap: "#ff4b4b", keruh: "#ffb020", asam: "#c9d21f", tidur: "#afb9c4" }
const G = 318 // telapak kaki
const DROP = "M0 -11 C-9 1 -12 6 -12 11 A12 12 0 0 0 12 11 C12 6 9 1 0 -11 Z"
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

class Spring {
  x: number
  v = 0
  k: number
  c: number
  constructor(x: number, k = 170, c = 17) { this.x = x; this.k = k; this.c = c }
  step(to: number, dt: number) { this.v += ((to - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x }
}

const eye = (id: string, cx: number, s: string) => `
  <g data-r="eye${s}"><clipPath id="${id}${s}"><ellipse rx="31" ry="35"/></clipPath>
  <ellipse rx="31" ry="35" fill="#fff"/><g clip-path="url(#${id}${s})">
  <g data-r="pup${s}"><ellipse rx="18" ry="21" fill="${INK}"/><circle cx="6" cy="-8" r="6.5" fill="#fff"/><circle cx="-6" cy="8" r="3" fill="#fff"/></g>
  <circle data-r="low${s}" r="60" fill="${LID}"/><rect data-r="up${s}" x="-50" y="-80" width="100" height="80" fill="${LID}"/></g>
  <path data-r="lash${s}" d="M-23 6 Q0 24 23 6" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
  <path data-r="brow${s}" d="M-18 4 Q0 -7 18 4" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></g>`.replace("<g data-r", `<g data-cx="${cx}" data-r`)

let seq = 0
export function createTirta(svg: SVGSVGElement, still = false): Tirta {
  const id = `tirta${++seq}`
  svg.setAttribute("viewBox", "-25 -50 410 410")
  svg.innerHTML = `
  <clipPath id="${id}c"><path data-r="clip"/></clipPath>
  <ellipse data-r="shadow" cx="180" cy="336" rx="92" ry="11" fill="#000" opacity=".22"/>
  <g data-r="root">
    <g data-r="footL"><path d="M-30 0 a30 17 0 0 1 60 0 q0 10 -10 10 h-40 q-10 0 -10 -10Z" fill="#0f6fb8"/></g>
    <g data-r="footR"><path d="M-30 0 a30 17 0 0 1 60 0 q0 10 -10 10 h-40 q-10 0 -10 -10Z" fill="#0f6fb8"/></g>
    <g data-r="body">
      <path data-r="stem" fill="none" stroke="${RIM}" stroke-width="8" stroke-linecap="round"/>
      <circle data-r="bulb" r="13" stroke="#fff" stroke-width="4"/>
      <path data-r="armL" fill="none" stroke="${RIM}" stroke-width="23" stroke-linecap="round"/>
      <path data-r="armR" fill="none" stroke="${RIM}" stroke-width="23" stroke-linecap="round"/>
      <path data-r="skin" fill="#dff4ff"/>
      <g clip-path="url(#${id}c)"><path data-r="back"/><path data-r="front"/>
        <circle data-r="b0" r="7" fill="#fff" opacity=".4"/><circle data-r="b1" r="4.5" fill="#fff" opacity=".4"/><circle data-r="b2" r="5.5" fill="#fff" opacity=".4"/>
        <path d="M250 300 C286 270 296 226 282 180 L310 180 L310 330 L220 330Z" fill="#003a78" opacity=".1"/></g>
      <path data-r="rim" fill="none" stroke="${RIM}" stroke-width="10" stroke-linejoin="round"/>
      <path d="M104 152 C112 134 124 120 138 108" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".9"/>
      <g data-r="face">
        <ellipse cx="104" cy="236" rx="15" ry="9" fill="#ff8fab" opacity=".75"/><ellipse cx="256" cy="236" rx="15" ry="9" fill="#ff8fab" opacity=".75"/>
        ${eye(id, 146, "L")}${eye(id, 214, "R")}
        <clipPath id="${id}m"><path data-r="mclip"/></clipPath>
        <path data-r="mouth" fill="#7a1f3d" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
        <g clip-path="url(#${id}m)"><ellipse data-r="tongue" rx="17" ry="13" fill="#ff7a9c"/></g>
        <circle data-r="snot" fill="#c9ecff" stroke="#fff" stroke-width="3" opacity=".9"/>
      </g>
      <path data-r="foreL" fill="none" stroke="${RIM}" stroke-width="23" stroke-linecap="round"/>
      <path data-r="foreR" fill="none" stroke="${RIM}" stroke-width="23" stroke-linecap="round"/>
    </g>
  </g>
  <g data-r="sign"><path d="M0 -26 L27 20 H-27Z" fill="#ffb020" stroke="#ffb020" stroke-width="13" stroke-linejoin="round"/><path d="M0 -13 V4" stroke="#4a2f00" stroke-width="8" stroke-linecap="round"/><circle cy="16" r="4.6" fill="#4a2f00"/></g>
  <g data-r="fx">${`<path d="${DROP}" opacity="0"/>`.repeat(18)}</g>
  <g fill="none" stroke="#8ea2ff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${[0, 1, 2].map((i) => `<path data-r="z${i}" d="M-9 -10 H9 L-9 10 H9" opacity="0"/>`).join("")}</g>`

  const R: Record<string, SVGElement> = {}
  svg.querySelectorAll<SVGElement>("[data-r]").forEach((e) => (R[e.dataset.r!] = e))
  const at = (k: string, a: string, v: string | number) => R[k].setAttribute(a, String(v))
  const drops = [...R.fx.children].map((el) => ({ el, x: 0, y: 0, vx: 0, vy: 0, life: 0, s: 1 }))

  let mood: Mood = "halo", level = 55, t = 0, mt = 0
  const S = (x: number, k?: number, c?: number) => new Spring(x, k, c)
  const s = {
    x: S(0, 130, 12), rot: S(0, 110, 11), sq: S(0, 330, 13), tip: S(0, 120, 6), lvl: S(level, 22, 7), murk: S(0, 30, 11), acid: S(0, 30, 11), slope: S(0, 55, 2.1), bulb: S(0, 190, 5),
    lid: S(0, 300, 26), tilt: S(0, 200, 20), low: S(0, 260, 22), pup: S(1, 260, 17), big: S(1, 260, 14), gx: S(0, 320, 30), gy: S(0, 320, 30),
    brow: S(0, 200, 20), browA: S(0, 200, 18), mw: S(20, 260, 17), mt: S(12, 260, 17), mb: S(12, 260, 17), sign: S(0, 280, 13),
    lx: S(50, 150, 13), ly: S(264, 150, 13), rx: S(310, 150, 13), ry: S(264, 150, 13), hide: S(0, 120, 20),
  }
  let amp = 4, y = 0, vPrev = 0
  let jump: { t: number; h: number; spin: boolean; air: boolean } | null = null
  let queued: [number, boolean] | null = null // klik saat masih di udara
  let spin = 0, joy = 0, blink = -1, nextBlink = 1.4, nextJump = 0, sacc = 0, sx = 0, sy = 0, hiccup = 2, spurt = 0
  let ptr: { x: number; y: number; at: number } | null = null

  const spray = (n: number, x: number, yy: number, spread: number, up: number) => {
    for (const d of drops) {
      if (!n) break
      if (d.life > 0) continue
      n--
      Object.assign(d, { x: x + (Math.random() - 0.5) * spread, y: yy, vx: (Math.random() - 0.5) * spread * 3.2, vy: -up * (0.6 + Math.random() * 0.6), life: 0.9, s: 0.45 + Math.random() * 0.55 })
    }
  }
  const doJump = (h: number, withSpin = false) => { if (!jump) jump = { t: 0, h, spin: withSpin, air: false } }

  function step(dt: number) {
    t += dt; mt += dt
    joy = Math.max(0, joy - dt)
    const m: Mood = joy > 0 && mood !== "tidur" ? "senang" : mood
    // Pose dasar, lalu tiap suasana menimpa yang perlu.
    const p = { x: 0, rot: Math.sin(t * 1.6) * 1.2, sq: Math.sin(t * 2.6) * 0.018, lid: 0, tilt: 0, low: 0, pup: 1, big: 1, brow: 0, browA: 0, mw: 20, mt: 13, mb: 13, lx: 48, ly: 266 + Math.sin(t * 2.6) * 3, rx: 312, ry: 266 + Math.sin(t * 2.6) * 3, sign: 0 }
    let auto: [number, number] | null = null
    const air = !!jump?.air

    if (m === "halo") {
      const c = mt % 5
      Object.assign(p, { mt: 5, mb: 36, mw: 24 })
      if (c < 2.6) Object.assign(p, { rx: 330 + Math.sin(t * 13) * 20, ry: 138 + Math.abs(Math.sin(t * 13)) * 7, rot: -5, low: 0.28 })
      if (joy <= 0 && mt > nextJump && c < 0.1) { doJump(20); nextJump = mt + 9 }
    } else if (m === "senang") {
      Object.assign(p, { low: 0.62, mw: 31, mt: 3, mb: 54, rot: Math.sin(t * 5) * 4, lx: 34, ly: 178 + Math.sin(t * 10) * 12, rx: 326, ry: 178 - Math.sin(t * 10) * 12 })
      if (air) Object.assign(p, { lx: 26, ly: 120, rx: 334, ry: 120 })
      if (joy <= 0 && mt > nextJump) { doJump(34); nextJump = mt + 2.8 + Math.random() * 1.6 }
    } else if (m === "waspada") {
      const shake = Math.sin(mt * 1.9) > 0.2 ? Math.sin(t * 46) : 0
      Object.assign(p, { x: shake * 2.6, rot: shake * 0.8, sq: -0.045, lid: 0.16, tilt: 13, pup: 0.72, brow: 1, browA: 17, mw: 16 + Math.sin(t * 9) * 2, mt: -14, mb: -9, lx: 128, ly: 276, rx: 232, ry: 276, sign: 1 })
      auto = [Math.sin(mt * 1.5) > 0 ? 10 : -10, 3]
    } else if (m === "meluap") {
      const f = Math.sin(t * 12)
      Object.assign(p, { x: Math.sin(t * 6) * 9, rot: Math.sin(t * 6) * 6, sq: f * 0.045, pup: 0.58, big: 1.13, brow: 1, browA: 14, mw: 16, mt: -24, mb: 30 + f * 6, lx: 22 + f * 10, ly: 146 + f * 42, rx: 338 + f * 10, ry: 146 - f * 42 })
      if (t > spurt) { spray(2, 196 + s.x.x + s.tip.x, 30, 26, 190); spurt = t + 0.2 }
    } else if (m === "keruh" || m === "asam") {
      Object.assign(p, { rot: Math.sin(t * 1.5) * 6, x: Math.sin(t * 1.5) * 5, lid: 0.42, tilt: 9, pup: 0.92, brow: 0.9, browA: 12, mw: 20, mt: -15, mb: -11, lx: 118, ly: 288, rx: 242, ry: 288, sign: 1 })
      auto = [Math.sin(t * 1.5) * 9, 9]
      if (mt > hiccup) { s.sq.v += 2.6; s.slope.v += 1.6; amp += 7; s.mb.v += 500; hiccup = mt + 2.2 + Math.random() * 1.5 }
      // Asam: mual, mulut mengerut dan badan bergoyang lebih cepat daripada keruh.
      if (m === "asam") Object.assign(p, { rot: Math.sin(t * 3.1) * 7, lid: 0.28, mw: 12 + Math.sin(t * 6) * 2, mt: -20, mb: -3 })
    } else {
      const b = Math.sin(t * 1.5)
      Object.assign(p, { lid: 1, rot: 7 + b * 1.5, sq: b * 0.045, mw: 9 + b * 2, mt: -9 - b * 2, mb: 10 + b * 3, lx: 62, ly: 280, rx: 298, ry: 280 })
    }

    // Lompat: ancang-ancang, melayang, lalu mendarat dengan pantulan dan cipratan.
    if (jump) {
      jump.t += dt
      const T = 0.36 + jump.h / 190, q = (jump.t - 0.17) / T
      if (q < 0) { p.sq = -0.2; p.ly += 12; p.ry += 12 }
      else if (q < 1) {
        if (!jump.air) { jump.air = true; s.sq.v += 3.4; s.tip.v -= 90 }
        y = -jump.h * 4 * q * (1 - q)
        if (jump.spin) spin = 360 * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q))
      } else {
        y = 0; spin = 0
        s.sq.v -= 2 + jump.h / 16; s.slope.v += (Math.random() < 0.5 ? -1 : 1) * (1 + jump.h / 22); s.bulb.v += 160; amp += 4 + jump.h / 5
        if (jump.h > 30) spray(8, 180, 316, 150, 170)
        jump = null
        if (queued) { doJump(...queued); queued = null }
      }
    }

    s.x.step(p.x, dt); s.rot.step(p.rot, dt); s.sq.step(p.sq, dt)
    const a = (s.x.v - vPrev) / dt; vPrev = s.x.v
    s.tip.step(-s.x.v * 0.12 - s.rot.v * 0.35, dt)
    s.slope.step(clamp(-a * 0.00025 - s.rot.v * 0.006, -0.5, 0.5), dt)
    s.bulb.step(-s.x.v * 0.1 - s.rot.v * 0.4, dt)
    s.lvl.step(level, dt); s.murk.step(mood === "keruh" ? 1 : 0, dt); s.acid.step(mood === "asam" ? 1 : 0, dt)
    amp += (4 - amp) * dt * 1.5

    if (ptr && t - ptr.at < 2.5 && m !== "tidur" && !auto) {
      const b = svg.getBoundingClientRect(), dx = ptr.x - (b.left + b.width / 2), dy = ptr.y - (b.top + b.height * 0.58), l = Math.hypot(dx, dy) || 1, r = Math.min(1, l / 120)
      auto = [(dx / l) * 12 * r, (dy / l) * 13 * r]
    } else if (t > sacc) { const look = Math.random() < 0.45; sx = look ? (Math.random() - 0.5) * 22 : 0; sy = look ? (Math.random() - 0.5) * 12 : 0; sacc = t + 1 + Math.random() * 2.2 }
    s.gx.step(auto ? auto[0] : sx, dt); s.gy.step(auto ? auto[1] : sy, dt)
    if (blink < 0 && t > nextBlink) blink = 0
    if (blink >= 0) { blink += dt; if (blink > 0.17) { blink = -1; nextBlink = t + (Math.random() < 0.22 ? 0.12 : 1.8 + Math.random() * 2.8) } }

    s.lid.step(p.lid, dt); s.tilt.step(p.tilt, dt); s.low.step(p.low, dt); s.pup.step(p.pup, dt); s.big.step(p.big, dt)
    s.brow.step(p.brow, dt); s.browA.step(p.browA, dt); s.mw.step(p.mw, dt); s.mt.step(p.mt, dt); s.mb.step(p.mb, dt); s.sign.step(p.sign, dt)
    s.lx.step(p.lx, dt); s.ly.step(p.ly, dt); s.rx.step(p.rx, dt); s.ry.step(p.ry, dt); s.hide.step(m === "tidur" ? 1 : 0, dt)
    for (const d of drops) if (d.life > 0) { d.life -= dt; d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.y > 330 && d.vy > 0) d.life = 0 }
  }

  function draw() {
    const tx = 196 + s.tip.x, sy1 = clamp(1 + s.sq.x, 0.62, 1.35), sx1 = Math.pow(sy1, -0.75)
    const skin = `M${tx} 34 C${tx - 6} 80 70 124 70 212 C70 274 118 ${G} 180 ${G} C242 ${G} 290 274 290 212 C290 136 ${tx + 14} 98 ${tx} 34 Z`
    for (const k of ["clip", "skin", "rim"]) at(k, "d", skin)
    at("root", "transform", `translate(0 ${y}) rotate(${spin} 180 200)`)
    at("body", "transform", `translate(${180 + s.x.x} ${G}) rotate(${s.rot.x}) scale(${sx1} ${sy1}) translate(-180 ${-G})`)
    const lift = -y
    at("shadow", "transform", `translate(${180 + s.x.x} 336) scale(${clamp(sx1 - lift / 110, 0.3, 1.4)}) translate(-180 -336)`)
    const dangle = Math.min(1, lift / 14)
    at("footL", "transform", `translate(${142 + s.x.x * 0.4} ${322 + dangle * 5}) rotate(${-dangle * 22})`)
    at("footR", "transform", `translate(${218 + s.x.x * 0.4} ${322 + dangle * 5}) rotate(${dangle * 22})`)

    // Permukaan air tetap mendatar terhadap bumi walau badan miring.
    const L = 308 - clamp(s.lvl.x, 0, 100) * 2.26, tilt = s.slope.x - Math.tan((s.rot.x * Math.PI) / 180)
    const surf = (dy: number, ph: number, f: number) => {
      let d = ""
      for (let x = 50; x <= 310; x += 13) d += `${d ? "L" : "M"}${x} ${(L + dy + tilt * (x - 180) + Math.sin(x * 0.042 + t * f + ph) * amp).toFixed(1)}`
      return d + "V340H50Z"
    }
    at("back", "d", surf(-8, 2, -2.1)); at("front", "d", surf(0, 0, 2.6))
    const mk = clamp(s.murk.x, 0, 1), ac = clamp(s.acid.x, 0, 1)
    // Keruh = cokelat; asam = hijau kekuningan. Dua pegas terpisah supaya peralihan tetap halus.
    const tint = (a: number[], b: number[], c: number[]) => a.map((v, i) => v + (b[i] - v) * mk + (c[i] - v) * ac)
    at("back", "fill", `rgb(${tint([124, 208, 252], [199, 164, 110], [190, 226, 110]).map(Math.round).join(" ")})`)
    at("front", "fill", `rgb(${tint([44, 168, 245], [146, 106, 58], [122, 184, 40]).map(Math.round).join(" ")})`)
    for (let i = 0; i < 3; i++) { const u = (t * (0.22 + i * 0.07) + i * 0.37) % 1, by = 306 - u * (306 - L); at(`b${i}`, "cx", 246 - i * 64 + Math.sin(t * 2 + i) * 5); at(`b${i}`, "cy", by); at(`b${i}`, "opacity", by > L + 12 ? 0.4 : 0) }

    const bx = 262 + s.bulb.x, by = 72 + Math.abs(s.bulb.x) * 0.15
    at("stem", "d", `M242 136 Q${252 + s.bulb.x * 0.3} 104 ${bx} ${by}`)
    at("bulb", "cx", bx); at("bulb", "cy", by); at("bulb", "fill", LIGHT[mood])
    at("bulb", "r", 13 + (mood === "tidur" ? 0 : Math.max(0, Math.sin(t * (mood === "meluap" || mood === "waspada" ? 9 : 2.6))) * 2.5))

    // Lengan di depan badan hanya saat tangan berada di perut.
    const arm = (n: "L" | "R", sh: number, hx: number, hy: number) => {
      const side = n === "L" ? -1 : 1, front = side * (hx - sh) < -8
      const d = `M${sh} 220 Q${(sh + hx) / 2 + side * 20} ${(220 + hy) / 2 + 12} ${hx} ${hy}`
      at(`arm${n}`, "d", d); at(`fore${n}`, "d", front ? d : "M0 0")
      at(`fore${n}`, "opacity", front ? 1 : 0)
    }
    arm("L", 82, s.lx.x, s.ly.x); arm("R", 278, s.rx.x, s.ry.x)

    const bl = blink >= 0 ? Math.sin((blink / 0.17) * Math.PI) : 0, gx = s.gx.x, gy = s.gy.x
    at("face", "transform", `translate(${gx * 0.35} ${gy * 0.3})`)
    for (const [n, cx, side] of [["L", 146, 1], ["R", 214, -1]] as const) {
      const lid = Math.max(clamp(s.lid.x, 0, 1), bl), closed = clamp((lid - 0.86) / 0.14, 0, 1)
      at(`eye${n}`, "transform", `translate(${cx} 188) scale(${s.big.x} ${s.big.x * (1 - bl * 0.12)})`)
      at(`pup${n}`, "transform", `translate(${gx * 0.95 + side * 2} ${gy * 0.9}) scale(${s.pup.x})`)
      at(`up${n}`, "transform", `translate(0 ${-36 + lid * 74}) rotate(${-side * s.tilt.x})`)
      at(`low${n}`, "cy", 97 - clamp(s.low.x, 0, 1) * 44)
      at(`lash${n}`, "opacity", closed)
      at(`brow${n}`, "opacity", clamp(s.brow.x, 0, 1)); at(`brow${n}`, "transform", `translate(0 ${-47 - (1 - s.brow.x) * -8}) rotate(${-side * s.browA.x})`)
    }
    const my = 238, w = s.mw.x, mouth = `M${180 - w} ${my} Q180 ${my + s.mt.x} ${180 + w} ${my} Q180 ${my + s.mb.x} ${180 - w} ${my} Z`
    at("mouth", "d", mouth); at("mclip", "d", mouth); at("tongue", "cx", 180); at("tongue", "cy", my + s.mb.x * 0.5 + 5)
    const snore = Math.max(0, Math.sin(t * 1.5)), hide = clamp(s.hide.x, 0, 1)
    at("snot", "r", hide * (4 + snore * 15)); at("snot", "cx", 200 + snore * 8); at("snot", "cy", 232 + snore * 4); at("snot", "stroke-width", hide * 3)

    at("sign", "transform", `translate(16 ${92 + Math.sin(t * 4) * 4}) rotate(${Math.sin(t * 7) * 7}) scale(${Math.max(0, s.sign.x)})`)
    const dc = `rgb(${tint([44, 168, 245], [146, 106, 58], [122, 184, 40]).map(Math.round).join(" ")})`
    for (const d of drops) { d.el.setAttribute("opacity", d.life > 0 ? String(clamp(d.life * 4, 0, 1)) : "0"); if (d.life > 0) { d.el.setAttribute("fill", dc); d.el.setAttribute("transform", `translate(${d.x} ${d.y}) rotate(${(Math.atan2(d.vy, d.vx) * 180) / Math.PI - 90}) scale(${d.s})`) } }
    for (let i = 0; i < 3; i++) { const u = (t * 0.3 + i / 3) % 1; at(`z${i}`, "opacity", hide * Math.sin(u * Math.PI)); at(`z${i}`, "transform", `translate(${292 + Math.sin(u * 7) * 9 + u * 34} ${70 - u * 92}) rotate(${Math.sin(u * 6) * 12}) scale(${0.5 + u * 0.8})`) }
  }

  let raf = 0, last = 0, acc = 0
  const tick = (now: number) => {
    acc += Math.min(0.05, (now - last) / 1000); last = now
    while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120 }
    draw()
    raf = requestAnimationFrame(tick)
  }
  const onPtr = (e: PointerEvent) => { ptr = { x: e.clientX, y: e.clientY, at: t } }
  // Pose diam: jalankan sampai pegas tenang, tanpa loncatan.
  const settle = () => { nextJump = Infinity; hiccup = Infinity; spurt = 0; for (let i = 0; i < 300; i++) step(1 / 120); blink = -1; draw() }
  addEventListener("pointermove", onPtr, { passive: true })
  if (!still) { y = 0; s.sq.x = 0.2; doJump(46) }
  draw()

  const api: Tirta = {
    set(m, l) {
      level = l
      if (m !== mood) { mood = m; mt = 0; nextJump = 0.5; hiccup = 1.6; if (!still) { s.sq.v -= 2.4; blink = 0 } }
      if (still) { s.lvl.x = l; settle() }
    },
    start() { if (still || raf) return; last = performance.now(); raf = requestAnimationFrame(tick) },
    stop() { cancelAnimationFrame(raf); raf = 0 },
    poke() {
      if (still) return
      if (mood === "tidur") { s.sq.v -= 5; s.slope.v += 2; amp += 8; return }
      const sedih = mood === "waspada" || mood === "meluap" || mood === "keruh" || mood === "asam"
      if (!sedih) joy = 1.9
      if (jump) queued = [sedih ? 22 : 48, !sedih]
      else doJump(sedih ? 22 : 48, !sedih)
    },
    destroy() { api.stop(); removeEventListener("pointermove", onPtr) },
  }
  return api
}
