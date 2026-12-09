// Makes Google Play phone screenshots (1080 x 1920) in store/screens/ from the
// design pictures in Reshit_Individual_Screens/, which the app was built and
// checked against. Each picture loses its iPhone status bar and home bar, and
// sits under a short caption in Nunito.
// Run on a Mac: node scripts/make-store-screens.js
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "store/screens");
fs.mkdirSync(OUT, { recursive: true });

const CREAM = "#FEF5F1";
const INK = "#2A0E36"; // tokens: ink (light)
const W = 1080;
const H = 1920;
// Quick Look draws square pictures: draw across the middle of a square, then
// cut the middle out.
const SQUARE = H;

// Settings (12) is left out: its picture shows a Purchases row the app hides.
const SHOTS = [
  ["02_Now.png", "One task that matters,", "right now."],
  ["04_Barrier.png", "Name what's", "in the way."],
  ["05_First_Action.png", "Make it one", "doable step."],
  ["06_Cue.png", "Set a cue to help", "you start."],
  ["10_Reflection.png", "See your week,", "kindly."],
  ["11_Support_Level.png", "Choose how much", "help you get."],
];

// In the 404 x 920 pictures: the iPhone status bar and home bar.
const CUT_TOP = 46;
const CUT_BOTTOM = 18;

const font = fs
  .readFileSync(path.join(ROOT, "node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf"))
  .toString("base64");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "reshit-screens-"));
try {
  SHOTS.forEach(([file, line1, line2], i) => {
    const source = path.join(ROOT, "Reshit_Individual_Screens", file);
    const pw = Number(execFileSync("sips", ["-g", "pixelWidth", source]).toString().match(/pixelWidth: (\d+)/)[1]);
    const ph = Number(execFileSync("sips", ["-g", "pixelHeight", source]).toString().match(/pixelHeight: (\d+)/)[1]);
    const picture = fs.readFileSync(source).toString("base64");

    // The picture, without the cut bars, as large as fits under the caption.
    const shownH = ph - CUT_TOP - CUT_BOTTOM;
    const room = { w: W - 120, h: H - 420 - 60 };
    const scale = Math.min(room.w / pw, room.h / shownH);
    const w = pw * scale;
    const h = shownH * scale;
    const x = (W - w) / 2;
    const y = 420;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${SQUARE}" height="${SQUARE}" viewBox="0 0 ${SQUARE} ${SQUARE}">
  <defs>
    <style>@font-face { font-family: "Nunito"; src: url(data:font/ttf;base64,${font}) format("truetype"); }</style>
    <clipPath id="shot"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="36"/></clipPath>
  </defs>
  <g transform="translate(${(SQUARE - W) / 2} 0)">
    <rect width="${W}" height="${H}" fill="${CREAM}"/>
    <text x="${W / 2}" y="190" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="84" fill="${INK}">${line1}</text>
    <text x="${W / 2}" y="300" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="84" fill="${INK}">${line2}</text>
    <g clip-path="url(#shot)">
      <image x="${x}" y="${y - CUT_TOP * scale}" width="${pw * scale}" height="${ph * scale}" xlink:href="data:image/png;base64,${picture}"/>
    </g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="36" fill="none" stroke="${INK}" stroke-opacity="0.08" stroke-width="3"/>
  </g>
</svg>`;
    const svgPath = path.join(work, `shot-${i + 1}.svg`);
    fs.writeFileSync(svgPath, svg);
    execFileSync("qlmanage", ["-t", "-s", String(SQUARE), "-o", work, svgPath], { stdio: "ignore" });
    const png = `${svgPath}.png`;
    execFileSync("sips", ["-c", String(H), String(W), png, "--out", png], { stdio: "ignore" });
    const out = path.join(OUT, `${String(i + 1).padStart(2, "0")}-${file.replace(/^\d+_/, "").replace(/\.png$/, "").toLowerCase()}.jpg`);
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "92", png, "--out", out], { stdio: "ignore" });
    console.log(`made ${path.relative(ROOT, out)}`);
  });
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
