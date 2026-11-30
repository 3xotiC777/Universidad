import { readFile, writeFile, readdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const mascot = await readFile("public/chiguiro.webp");
  await page.evaluate(async (bytes) => {
    const image = new Image();
    image.src = "data:image/webp;base64," + bytes;
    await image.decode();
    window.mascot = image;
  }, mascot.toString("base64"));
  const base = "android/app/src/main/res";
  for (const folder of await readdir(base)) {
    for (const file of await readdir(base + "/" + folder)) {
      if (!file.endsWith(".png") || !/^(ic_launcher|splash)/.test(file))
        continue;
      const path = base + "/" + folder + "/" + file;
      const old = await readFile(path);
      const width = old.readUInt32BE(16),
        height = old.readUInt32BE(20);
      const png = await page.evaluate(
        ({ width, height, file }) => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const c = canvas.getContext("2d");
          const img = window.mascot;
          const side = Math.min(width, height);
          let size = side * 0.57;
          c.fillStyle = "#83d2fb";
          if (file === "splash.png") {
            c.fillRect(0, 0, width, height);
            size = side * 0.24;
          } else if (!file.includes("foreground")) {
            const round = file.includes("round");
            c.beginPath();
            c.roundRect(0, 0, width, height, side * (round ? 0.5 : 0.25));
            c.fill();
            size = side * (round ? 0.76 : 0.86);
          }
          const h = size * img.naturalHeight / img.naturalWidth;
          c.imageSmoothingQuality = "high";
          c.drawImage(img, (width - size) / 2, (height - h) / 2, size, h);
          return canvas.toDataURL().split(",")[1];
        },
        { width, height, file },
      );
      await writeFile(path, Buffer.from(png, "base64"));
    }
  }
} finally {
  await browser.close();
}
