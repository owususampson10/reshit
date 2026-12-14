// Makes the Google Play store pictures in store/ from the brand logo.
// Run on a Mac: node scripts/make-store-art.js
// Same method as make-icons.js: draw an SVG, turn it into a PNG with macOS
// Quick Look (qlmanage), then sips sets the exact size.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "store");
fs.mkdirSync(OUT, { recursive: true });

// Colours and shapes from the splash (src/ui/Splash.tsx, 00_Splash.png).
const CREAM = "#FEF5F1";
const LILAC = "#F5DBFD";
const MINT = "#CFEBE6";
const YELLOW = "#FEE1A7";
const LILAC_PATH =
  "M463 0C425 75 435 150 520 205C580 244 650 266 705 285C765 304 800 336 830 388C860 440 890 466 941 480V0Z";
const MINT_PATH =
  "M0 0C90 4 170 56 235 126C290 188 350 226 430 248C490 264 530 291 555 336C590 390 575 448 575 448H0Z";
const YELLOW_PATH =
  "M378 448C430 390 520 352 600 301C690 236 780 217 870 217C900 219 925 222 941 225V448Z";

/** A brand SVG's drawing, without its outer <svg> and <title>. */
function inner(file) {
  return fs
    .readFileSync(path.join(ROOT, "assets/brand", file), "utf8")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<title>[\s\S]*?<\/title>/, "");
}

// Play's feature graphic: 1024 x 500. Play may cover the edges with its own
// buttons, so the logo stays in the middle, clear of them.
const W = 1024;
const H = 500;
const LOGO = 420; // Reshit_Logo_Full.svg is square (680 x 680)
// Quick Look makes square pictures, so the banner is drawn across the middle
// of a ${W} x ${W} square and the middle is cut out.
const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}"><g transform="translate(0 ${(W - H) / 2})">
  <rect width="${W}" height="${H}" fill="${CREAM}"/>
  <svg x="${W - 480}" y="0" width="480" height="245" viewBox="0 0 941 480" preserveAspectRatio="none"><path d="${LILAC_PATH}" fill="${LILAC}"/></svg>
  <svg x="0" y="${H - 200}" width="${W}" height="200" viewBox="0 0 941 448" preserveAspectRatio="none">
    <path d="${MINT_PATH}" fill="${MINT}"/>
    <path d="${YELLOW_PATH}" fill="${YELLOW}"/>
  </svg>
  <svg x="${(W - LOGO) / 2}" y="${(H - LOGO) / 2 + 10}" width="${LOGO}" height="${LOGO}" viewBox="0 0 680 680">${inner("Reshit_Logo_Full.svg")}</svg>
</g></svg>`;

const work = fs.mkdtempSync(path.join(os.tmpdir(), "reshit-store-"));
try {
  const source = path.join(work, "feature-graphic.svg");
  fs.writeFileSync(source, banner);
  execFileSync("qlmanage", ["-t", "-s", String(W), "-o", work, source], { stdio: "ignore" });
  // Keep the middle 1024 x 500, then drop the see-through layer (Play wants
  // none here) by saving as JPEG.
  const square = `${source}.png`;
  const jpg = path.join(OUT, "feature-graphic.jpg");
  execFileSync("sips", ["-c", String(H), String(W), square, "--out", square], { stdio: "ignore" });
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "95", square, "--out", jpg], { stdio: "ignore" });
  console.log("made store/feature-graphic.jpg");

  // Play's app icon: 512 x 512, from the app icon (already flat).
  execFileSync("sips", ["-z", "512", "512", path.join(ROOT, "assets/images/icon.png"), "--out", path.join(OUT, "icon-512.png")], { stdio: "ignore" });
  console.log("made store/icon-512.png");
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
