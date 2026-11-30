import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { App } from "@capacitor/app";
import { version } from "../package.json";
import { dateKey, addDays, dayNumber } from "./academic.js";
export const native = Capacitor.getPlatform() === "android";
export const download =
  "https://github.com/3xotiC777/Universidad/releases/latest/download/Entreclase.apk";
export async function latestVersion() {
  const response = await fetch(
    "https://api.github.com/repos/3xotiC777/Universidad/releases/latest",
    { cache: "no-store" },
  );
  if (!response.ok) throw Error("No se pudo comprobar la versión publicada.");
  const release = await response.json(),
    asset = release.assets.find((a) => a.name === "Entreclase.apk");
  if (!asset?.digest?.startsWith("sha256:"))
    throw Error("No se pudo verificar la publicación.");
  const info = native ? await App.getInfo() : { version };
  const order = (v) => v.replace(/^v/, "").split(".").map(Number);
  const a = order(release.tag_name),
    b = order(info.version);
  const first = a.findIndex((n, i) => n !== b[i]);
  return {
    available: first >= 0 && a[first] > b[first],
    tag: release.tag_name,
    sha256: asset.digest.slice(7),
    current: info.version,
  };
}
export const installUpdate = (release) =>
  registerPlugin("FolioDevice").installUpdate({
    tag: release.tag,
    sha256: release.sha256,
  });
export async function allowNotifications() {
  if (!native)
    throw Error(
      "Los avisos con la app cerrada se activan desde la app Android.",
    );
  const result = await LocalNotifications.requestPermissions();
  if (result.display !== "granted")
    throw Error("Activa los avisos de Entreclase en los ajustes de Android.");
}
export async function exactSettings() {
  if (native) await LocalNotifications.changeExactNotificationSetting();
}
export async function exactAllowed() {
  return (
    !native ||
    (await LocalNotifications.checkExactNotificationSetting()).exact_alarm ===
      "granted"
  );
}
let queue = Promise.resolve();
export function syncNotifications(state) {
  if (!native) return Promise.resolve();
  queue = queue
    .catch(() => {})
    .then(async () => {
      const pending = (await LocalNotifications.getPending()).notifications;
      if (!state) await LocalNotifications.removeAllDeliveredNotifications();
      const wanted = [];
      if (
        state &&
        (await LocalNotifications.checkPermissions()).display === "granted"
      ) {
        const { classes, modules, term, tasks, profile } = state,
          now = new Date();
        const titles = new Map(modules.map((m) => [m.id, m.title]));
        if (profile.class_alerts && term && classes.length) {
          const firstDay =
            dateKey(now) > term.starts
              ? now
              : new Date(term.starts + "T12:00:00");
          for (
            let d = firstDay;
            dateKey(d) <= term.ends && wanted.length < 1200;
            d = addDays(d, 1)
          ) {
            for (const c of classes.filter((c) => c.weekday === dayNumber(d))) {
              const at = new Date(
                new Date(dateKey(d) + "T" + c.starts).getTime() - 600000,
              );
              if (at > now)
                wanted.push({
                  key: c.id + dateKey(d),
                  at,
                  title: titles.get(c.module_id),
                  body:
                    "Tu clase empieza en 10 min" +
                    (c.room ? " · " + c.room : ""),
                });
            }
          }
        }
        for (const t of tasks) {
          const at = new Date(t.event_at);
          if (at > now && !t.done)
            wanted.push({
              key: t.id,
              at,
              title: t.title,
              body: titles.get(t.module_id) || "Entreclase",
            });
        }
      }
      wanted.sort((a, b) => a.at - b.at);
      const exact = wanted.length ? await exactAllowed() : false;
      const alerts = new Map();
      for (const e of wanted.slice(0, 450)) {
        const signature = JSON.stringify([e.key, e.at, e.title, e.body, exact]);
        let id = 1;
        for (const c of signature)
          id = (Math.imul(id, 31) + c.charCodeAt(0)) >>> 0;
        id = (id % 2147483646) + 1;
        while (alerts.has(id)) id = (id % 2147483646) + 1;
        alerts.set(id, {
          id,
          title: e.title,
          body: e.body,
          schedule: { at: e.at, allowWhileIdle: true },
          channelId: "folio-agenda",
        });
      }
      const old = new Set(pending.map((n) => n.id));
      const remove = pending
        .filter((n) => !alerts.has(n.id))
        .map((n) => ({ id: n.id }));
      if (remove.length)
        await LocalNotifications.cancel({ notifications: remove });
      const add = [...alerts.values()].filter((n) => !old.has(n.id));
      if (add.length) {
        await LocalNotifications.createChannel({
          id: "folio-agenda",
          name: "Clases y recordatorios",
          importance: 4,
        });
        await LocalNotifications.schedule({ notifications: add });
      }
    });
  return queue;
}
