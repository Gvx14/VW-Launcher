import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const MARK_V =
  ".cloud-attachments/e94c180c99ee11de6a99b263872626fdb7e03a80867ea1ca2da4fa345865d5a5.webp";
const WORDMARK =
  ".cloud-attachments/27ca3f5d75069c66ea44204407dd848a7f12a20dfdd901fded4e4929431aefa0.webp";

await mkdir("src/assets", { recursive: true });

/** Ink of the black V on its white plate, as a one-channel alpha mask. */
async function inkMask(file) {
  const plate = await sharp(file).flatten({ background: "#ffffff" }).trim({ threshold: 10 }).png().toBuffer();
  const { width, height } = await sharp(plate).metadata();
  const { data, info } = await sharp(plate)
    .greyscale()
    .extractChannel(0)
    .negate()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 1) throw new Error(`mask has ${info.channels} channels`);
  return { width, height, alpha: data };
}

function tinted({ width, height, alpha }, color) {
  const [r, g, b] = color;
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = alpha[i];
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

const mask = await inkMask(MARK_V);
console.log("V mark:", mask.width, "x", mask.height);

const whiteMark = await tinted(mask, [255, 255, 255]);
const blackMark = await tinted(mask, [11, 14, 17]);

async function place(mark, side, fill, background, out) {
  const meta = await sharp(mark).metadata();
  const scale = Math.min((side * fill) / meta.width, (side * fill) / meta.height);
  const resized = await sharp(mark)
    .resize({
      width: Math.max(1, Math.round(meta.width * scale)),
      height: Math.max(1, Math.round(meta.height * scale)),
      fit: "fill",
    })
    .png()
    .toBuffer();
  const size = await sharp(resized).metadata();
  await sharp({ create: { width: side, height: side, channels: 4, background } })
    .composite([
      {
        input: resized,
        left: Math.round((side - size.width) / 2),
        top: Math.round((side - size.height) / 2),
      },
    ])
    .png()
    .toFile(out);
  console.log("wrote", out);
}

await place(whiteMark, 1024, 0.62, "#0b0e11", "src/assets/icon-source.png");
await place(whiteMark, 256, 0.84, { r: 0, g: 0, b: 0, alpha: 0 }, "src/assets/logo-mark.png");
await place(blackMark, 256, 0.84, { r: 0, g: 0, b: 0, alpha: 0 }, "src/assets/logo-mark-black.png");

// The wordmark attachment already carries transparency.
await sharp(WORDMARK)
  .trim({ threshold: 10 })
  .resize({ width: 720, withoutEnlargement: true })
  .png()
  .toFile("src/assets/logo-server.png");
console.log("wrote src/assets/logo-server.png");
