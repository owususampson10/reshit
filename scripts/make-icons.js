// Makes the app icons from the brand logo (assets/brand/Reshit_Icon.svg).
// Run on a Mac: node scripts/make-icons.js
// It draws each icon as an SVG, then uses macOS Quick Look (qlmanage) to turn
// it into a 1024 x 1024 PNG in assets/images/. Re-run it if the logo changes.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "assets/images");
const SIZE = 1024;
// The splash and app background (00_Splash.png).
const CREAM = "#FEF5F1";

const logo = fs.readFileSync(path.join(ROOT, "assets/brand/Reshit_Icon.svg"), "utf8");
// The logo's drawing, without its outer <svg> and <title>.
const inner = logo
  .replace(/^[\s\S]*?<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "")
  .replace(/<title>[\s\S]*?<\/title>/, "");
const LOGO_BOX = { x: 95, y: 0, w: 490, h: 430 };

/** The logo, `width` px wide, centred on the square. */
function placed(width) {
  const height = (width * LOGO_BOX.h) / LOGO_BOX.w;
  const x = (SIZE - width) / 2;
  const y = (SIZE - height) / 2;
  return `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.w} ${LOGO_BOX.h}">${inner}</svg>`;
}

const square = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`;

// Android shows only the middle 66 of an adaptive icon's 108 units for sure
// (a circle 61% wide). The logo's corners must fit inside that circle:
// its diagonal is 652 per 490 wide, so 470 px wide fits a 626 px circle.
const SAFE_WIDTH = 470;

// The R alone, one colour, with the road and flag cut out: Android 13's
// themed icon uses only its shape.
const EMBLEM_BOX = { x: 200, y: 110, w: 310, h: 310 };
const road = logo.match(/<path id="winding-path" d="([^"]+)"/)[1];
const letter = logo.match(/<path id="letter-r" d="([^"]+)"/)[1];
const pennant = logo.match(/<path id="flag-pennant" d="([^"]+)"/)[1];
const monoWidth = 430; // a square's diagonal: 430 x 1.41 = 608, inside 626
const monochrome = square(`
  <svg x="${(SIZE - monoWidth) / 2}" y="${(SIZE - monoWidth) / 2}" width="${monoWidth}" height="${monoWidth}" viewBox="${EMBLEM_BOX.x} ${EMBLEM_BOX.y} ${EMBLEM_BOX.w} ${EMBLEM_BOX.h}">
    <defs><mask id="cut" maskUnits="userSpaceOnUse" x="200" y="110" width="310" height="310">
      <rect x="200" y="110" width="310" height="310" fill="white"/>
      <path d="${road}" fill="black" fill-rule="evenodd"/>
      <path d="M351 178 V263" stroke="black" stroke-width="7" stroke-linecap="round"/>
      <path d="${pennant}" fill="black"/>
    </mask></defs>
    <path d="${letter}" fill="#FFFFFF" mask="url(#cut)"/>
  </svg>`);

const icons = {
  // iOS and the fallback: a full square, no see-through pixels.
  "icon.png": square(`<rect width="${SIZE}" height="${SIZE}" fill="${CREAM}"/>${placed(800)}`),
  // Android: drawn over the cream background colour set in app.json.
  "android-icon-foreground.png": square(placed(SAFE_WIDTH)),
  "android-icon-monochrome.png": monochrome,
};

const work = fs.mkdtempSync(path.join(os.tmpdir(), "reshit-icons-"));
try {
  for (const [name, svg] of Object.entries(icons)) {
    const source = path.join(work, name.replace(/\.png$/, ".svg"));
    fs.writeFileSync(source, svg);
    execFileSync("qlmanage", ["-t", "-s", String(SIZE), "-o", work, source], { stdio: "ignore" });
    fs.copyFileSync(`${source}.png`, path.join(OUT, name));
    console.log(`made assets/images/${name}`);
  }
  // Apple refuses an app icon with a see-through layer, even an unused one:
  // a trip through JPEG (best quality) drops it.
  const icon = path.join(OUT, "icon.png");
  const flat = path.join(work, "icon.jpg");
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "100", icon, "--out", flat], { stdio: "ignore" });
  execFileSync("sips", ["-s", "format", "png", flat, "--out", icon], { stdio: "ignore" });
  // The browser tab icon, for web testing.
  execFileSync("sips", ["-z", "48", "48", icon, "--out", path.join(OUT, "favicon.png")], { stdio: "ignore" });
  console.log("flattened icon.png; made favicon.png");
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
