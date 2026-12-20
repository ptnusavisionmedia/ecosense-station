const fs = require("fs");
const S = 112 / 256;
const sc = (d) => {
  const t = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g); let out = [], cmd = null, idx = 0;
  for (const tok of t) {
    if (/[A-Za-z]/.test(tok)) { cmd = tok; idx = 0; out.push(tok); continue; }
    let v = parseFloat(tok);
    if (cmd === "A") { const i = idx % 7; if (i === 0 || i === 1 || i === 5 || i === 6) v *= S; }
    else v *= S;
    idx++; out.push(+v.toFixed(3));
  }
  return out.join(" ");
};
const mk = (variant, textColor, outPath) => [
  { command: "file.new", params: { name: "EcoSense lockup " + variant, width: 640, height: 112, units: "Points", backgroundContents: "transparent" } },
  { command: "shape.rectangle", params: { x: 0, y: 0, width: 112, height: 112, radius: 25 } },
  { command: "paint.setFill", params: { color: "#5e6ad2" } },
  { command: "paint.setStroke", params: { none: true } },
  { command: "path.create", params: { d: sc("M128 38 C128 38 70 100 70 152 A58 58 0 0 0 186 152 C186 100 128 38 128 38 Z"), closed: true } },
  { command: "paint.setFill", params: { none: true } },
  { command: "paint.setStroke", params: { color: "#ffffff" } },
  { command: "stroke.set", params: { weight: 4.4, join: "round", cap: "round" } },
  { command: "path.create", params: { d: sc("M70 152 C88 138 108 166 128 152 C148 138 168 166 186 152 A58 58 0 0 1 70 152 Z"), closed: true } },
  { command: "paint.setFill", params: { color: "#ffffff" } },
  { command: "paint.setStroke", params: { none: true } },
  { command: "text.create", params: { x: 136, y: 72, text: "EcoSense Station", size: 52, font: "Inter", style: "SemiBold", color: textColor } },
  { command: "type.createOutlines", params: {} },
  { command: "artboard.fitToArt", params: {} },
  { command: "document.export", params: { path: outPath, format: "svg" } },
];
fs.writeFileSync("lockup-dark.json", JSON.stringify(mk("untuk latar gelap", "#f7f8f8", process.argv[2] + "/logo-lockup-on-dark.svg")));
fs.writeFileSync("lockup-light.json", JSON.stringify(mk("untuk latar terang", "#0f1115", process.argv[2] + "/logo-lockup-on-light.svg")));
