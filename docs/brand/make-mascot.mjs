// Maskot "Tirta". Jalankan: node docs/brand/make-mascot.mjs
// Menulis SVG ke web/public/mascot, lalu VectorCraft mengekspor PNG-nya.
import { writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
const OUT = fileURLToPath(new URL("../../web/public/mascot/", import.meta.url))
const CLI = "C:/Program Files/ArtCraft/VectorCraft/vectorcraft-cli.exe"
const INK = "#12304a"
const BODY = "M178 26 C174 76 60 118 60 208 A100 100 0 0 0 260 208 C260 136 196 98 178 26 Z"

const limb = (d) => `<path d="${d}" fill="none" stroke="#3f7fd0" stroke-width="18" stroke-linecap="round"/>`
const line = (d, w = 7, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const openEyes = (dy = 0) => [124, 196].map((x) =>
  `<ellipse cx="${x}" cy="${188 + dy}" rx="13" ry="17" fill="${INK}"/><circle cx="${x + 5}" cy="${181 + dy}" r="5.5" fill="#fff"/><circle cx="${x - 4}" cy="${195 + dy}" r="2.5" fill="#fff"/>`).join("")

const DOWN = limb("M66 222 C40 230 30 250 36 272") + limb("M254 222 C280 230 290 250 284 272")
const WORRY = line("M106 164 Q118 152 138 149", 6) + line("M214 164 Q202 152 182 149", 6)
const SIGN = `<path d="M34 92 L58 134 H10 Z" fill="#f5a623" stroke="#f5a623" stroke-width="8" stroke-linejoin="round"/>` + line("M34 104 V118", 6, "#3a2600") + `<circle cx="34" cy="128" r="3.4" fill="#3a2600"/>`
const drip = (d) => `<path d="${d}" fill="#4aa8ea"/>`

const MOODS = {
  meluap: { level: 104, light: "#e5484d", title: "kewalahan, air meluap", arms: limb("M66 206 C40 194 30 170 34 146") + limb("M254 206 C282 194 290 170 286 146"),
    face: openEyes(2) + WORRY + `<ellipse cx="160" cy="226" rx="13" ry="15" fill="${INK}"/>`,
    extra: ["M128 18 c-9 12 -12 17 -12 22 a12 12 0 0 0 24 0 c0 -5 -3 -10 -12 -22 Z", "M222 20 c-9 12 -12 17 -12 22 a12 12 0 0 0 24 0 c0 -5 -3 -10 -12 -22 Z", "M84 62 c-7 10 -9 13 -9 17 a9 9 0 0 0 18 0 c0 -4 -2 -7 -9 -17 Z"].map(drip).join("") },
  keruh: { level: 246, light: "#f5a623", title: "tidak nyaman, kualitas air perlu dicek", water: ["#b08a55", "#7a5a34"], foam: "#cfb184", arms: DOWN,
    face: openEyes(2) + WORRY + line("M142 226 Q160 212 178 226"), extra: SIGN },
  halo: { level: 246, light: "#34c77b", title: "menyapa",
    arms: limb("M66 224 C42 232 34 250 38 266") + limb("M254 206 C282 196 292 172 290 146"),
    face: openEyes() + `<path d="M142 212 Q160 238 178 212 Z" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`,
    extra: line("M306 128 C312 134 315 142 315 150", 5, "#5e6ad2") + line("M270 128 C266 134 264 140 264 146", 5, "#5e6ad2") },
  senang: { level: 158, light: "#34c77b", title: "senang, kondisi normal",
    arms: limb("M66 206 C40 194 30 170 34 146") + limb("M254 206 C282 194 290 170 286 146"),
    face: line("M110 192 Q124 172 138 192", 8) + line("M182 192 Q196 172 210 192", 8) + `<path d="M136 208 Q160 246 184 208 Z" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M149 224 Q160 216 171 224 Q160 236 149 224 Z" fill="#ff8fa3"/>`,
    extra: ["M30 96 c-9 12 -12 17 -12 22 a12 12 0 0 0 24 0 c0 -5 -3 -10 -12 -22 Z", "M80 50 c-7 10 -9 13 -9 17 a9 9 0 0 0 18 0 c0 -4 -2 -7 -9 -17 Z", "M300 92 c-7 10 -9 13 -9 17 a9 9 0 0 0 18 0 c0 -4 -2 -7 -9 -17 Z"].map((d) => `<path d="${d}" fill="#4aa8ea"/>`).join("") },
  waspada: { level: 288, light: "#f5a623", title: "waspada, air rendah",
    arms: DOWN,
    face: openEyes(4) + WORRY + line("M144 232 Q152 222 160 230 Q168 238 176 228"),
    extra: SIGN },
  tidur: { level: 246, light: "#9aa7b4", title: "tidur, perangkat offline",
    arms: limb("M66 224 C46 236 44 254 52 268") + limb("M254 224 C274 236 276 254 268 268"),
    face: line("M110 190 Q124 202 138 190") + line("M182 190 Q196 202 210 190") + `<ellipse cx="160" cy="222" rx="8" ry="6" fill="${INK}"/>`,
    extra: line("M282 62 H304 L282 88 H304", 6, "#7b86e8") + line("M268 26 H282 L268 42 H282", 5, "#7b86e8") },
}

for (const [name, m] of Object.entries(MOODS)) {
  const y = m.level
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="328" height="340" viewBox="0 0 328 340">
<title>Tirta, maskot EcoSense: ${m.title}</title>
<defs>
<linearGradient id="kulit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3f5ff"/><stop offset="1" stop-color="#a9dcfb"/></linearGradient>
<linearGradient id="air" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="308"><stop offset="0" stop-color="${m.water?.[0] ?? "#63bdf5"}"/><stop offset="1" stop-color="${m.water?.[1] ?? "#5e6ad2"}"/></linearGradient>
<clipPath id="badan"><path d="${BODY}"/></clipPath>
</defs>
${line("M240 136 L262 92", 6, "#3f7fd0")}<circle cx="264" cy="86" r="10" fill="${m.light}" stroke="#fff" stroke-width="3"/>
<ellipse cx="128" cy="314" rx="25" ry="13" fill="#3f51b5"/><ellipse cx="192" cy="314" rx="25" ry="13" fill="#3f51b5"/>
${m.arms}
<path d="${BODY}" fill="url(#kulit)"/>
<g clip-path="url(#badan)">
<path d="M40 ${y - 7} C80 ${y - 25} 112 ${y + 9} 160 ${y - 7} C208 ${y - 25} 240 ${y + 9} 280 ${y - 7} V320 H40 Z" fill="${m.foam ?? "#8fd0f8"}"/>
<path d="M40 ${y} C80 ${y + 16} 112 ${y - 16} 160 ${y} C208 ${y + 16} 240 ${y - 16} 280 ${y} V320 H40 Z" fill="url(#air)"/>
${y < 270 ? `<circle cx="206" cy="276" r="6" fill="#fff" opacity=".35"/><circle cx="192" cy="262" r="3.5" fill="#fff" opacity=".35"/>` : ""}
</g>
<path d="${BODY}" fill="none" stroke="#3f7fd0" stroke-width="7" stroke-linejoin="round"/>
<path d="M92 160 C102 138 122 122 140 110" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".85"/>
<ellipse cx="98" cy="216" rx="13" ry="8" fill="#ff8fa3" opacity=".65"/><ellipse cx="222" cy="216" rx="13" ry="8" fill="#ff8fa3" opacity=".65"/>
${m.face}
${m.extra}
</svg>
`
  writeFileSync(`${OUT}tirta-${name}.svg`, svg)
  execFileSync(CLI, ["convert", `${OUT}tirta-${name}.svg`, `${OUT}tirta-${name}.png`, "--width", "656"], { stdio: "pipe" })
  console.log("ok", name)
}
