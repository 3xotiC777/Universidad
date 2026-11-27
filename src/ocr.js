import { days, fold } from "./academic.js";
const aliases = [
  ["lunes", "lun", "lu"],
  ["martes", "mar", "ma"],
  ["miercoles", "mie", "mi"],
  ["jueves", "jue", "ju"],
  ["viernes", "vie", "vi"],
  ["sabado", "sab", "sa"],
  ["domingo", "dom", "do"],
];
const dayOf = (word) =>
  aliases.findIndex((group) =>
    group.includes(fold(word).replace(/[^a-z]/g, "")),
  ) + 1;
const clock = /\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g;
const times = (text) =>
  [...text.matchAll(clock)].map((m) => m[1].padStart(2, "0") + ":" + m[2]);
const centerX = (w) => (w.x0 + w.x1) / 2;
const centerY = (w) => (w.y0 + w.y1) / 2;
export function parseSchedule(lines) {
  const positioned = lines.flatMap((l) => l.words || []);
  const headers = positioned.filter((w) => dayOf(w.text));
  const axis = headers.filter((w) =>
    headers.some(
      (v) =>
        v !== w &&
        dayOf(v.text) !== dayOf(w.text) &&
        Math.abs(centerY(v) - centerY(w)) < Math.max(12, w.y1 - w.y0),
    ),
  );
  const result = [];
  if (axis.length >= 2) {
    const sorted = axis.sort((a, b) => centerX(a) - centerX(b));
    const dx =
      (centerX(sorted.at(-1)) - centerX(sorted[0])) / (sorted.length - 1);
    const left = centerX(sorted[0]) - dx / 2,
      top = Math.max(...axis.map((w) => w.y1));
    const anchors = positioned
      .filter((w) => centerX(w) < left && w.y0 >= top && times(w.text).length)
      .sort((a, b) => a.y0 - b.y0);
    const slots = [];
    for (const a of anchors) {
      const last = slots.at(-1);
      if (
        last &&
        Math.abs(last.y - centerY(a)) < Math.max(8, (a.y1 - a.y0) * 0.7)
      )
        last.times.push(...times(a.text));
      else slots.push({ y: centerY(a), times: times(a.text) });
    }
    const cells = new Map();
    for (const w of positioned) {
      if (centerX(w) < left || w.y0 < top || !slots.length) continue;
      const col = sorted.reduce((a, b) =>
        Math.abs(centerX(a) - centerX(w)) <= Math.abs(centerX(b) - centerX(w))
          ? a
          : b,
      );
      const idx = slots.reduce(
        (best, row, i) =>
          Math.abs(row.y - centerY(w)) < Math.abs(slots[best].y - centerY(w))
            ? i
            : best,
        0,
      );
      const key = idx + "-" + dayOf(col.text);
      if (!cells.has(key))
        cells.set(key, { idx, weekday: dayOf(col.text), words: [] });
      cells.get(key).words.push(w);
    }
    for (const { idx, weekday, words } of cells.values()) {
      const start = slots[idx].times[0],
        end = slots[idx].times[1] || slots[idx + 1]?.times[0] || "";
      const title = words
        .sort((a, b) =>
          Math.abs(centerY(a) - centerY(b)) < Math.max(6, (a.y1 - a.y0) * 0.6)
            ? a.x0 - b.x0
            : a.y0 - b.y0,
        )
        .map((w) => w.text)
        .join(" ")
        .trim();
      if (/[\p{L}]{2}/u.test(title))
        result.push({ title, weekday, starts: start, ends: end, room: "" });
    }
    if (result.length) return result;
  }
  let weekday = 0;
  for (const line of lines) {
    const labels = line.text.split(/\s+/);
    const day = labels.map(dayOf).find(Boolean);
    if (day) weekday = day;
    const t = times(line.text);
    if (!weekday || !t.length) continue;
    const title = labels
      .filter((w) => !dayOf(w))
      .join(" ")
      .replace(clock, "")
      .replace(/^[\s|:–—-]+|[\s|:–—-]+$/g, "")
      .replace(/^(a|hasta)\s+/i, "")
      .trim();
    result.push({ title, weekday, starts: t[0], ends: t[1] || "", room: "" });
  }
  return result;
}
export async function readTimetable(file, onProgress) {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  const { resizePhoto } = await import("./api.js");
  const blob = await resizePhoto(file, 2400, 0.93);
  let lines;
  if (Capacitor.isNativePlatform()) {
    const jpeg = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    ({ lines } = await registerPlugin("FolioDevice").recognize({ jpeg }));
  } else {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("spa", 1, {
      logger: (m) => {
        if (m.status === "recognizing text")
          onProgress(Math.round(m.progress * 100));
      },
    });
    try {
      const { data } = await worker.recognize(blob, {}, { blocks: true });
      lines = (data.blocks || []).flatMap((b) =>
        b.paragraphs.flatMap((p) =>
          p.lines.map((l) => ({
            text: l.text.trim(),
            words: l.words.map((w) => ({ text: w.text, ...w.bbox })),
          })),
        ),
      );
    } finally {
      await worker.terminate();
    }
  }
  return {
    rows: parseSchedule(lines),
    text: lines.map((l) => l.text).join("\n"),
  };
}
