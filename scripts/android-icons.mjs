import { readFile, writeFile, readdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  const logo = await readFile("public/folio.svg", "utf8");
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
        async ({ logo, width, height, file }) => {
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const c = canvas.getContext("2d"),
            img = new Image();
          img.src = "data:image/svg+xml," + encodeURIComponent(logo);
          await img.decode();
          const splash = file === "splash.png",
            size =
              Math.min(width, height) *
              (splash ? 0.19 : file.includes("foreground") ? 0.65 : 0.96);
          if (splash) {
            c.fillStyle = "#362791";
            c.fillRect(0, 0, width, height);
          }
          c.drawImage(img, (width - size) / 2, (height - size) / 2, size, size);
          return canvas.toDataURL().split(",")[1];
        },
        { logo, width, height, file },
      );
      await writeFile(path, Buffer.from(png, "base64"));
    }
  }
} finally {
  await browser.close();
}
