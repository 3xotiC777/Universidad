export const days = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];
export const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const localTime = (d) => dateKey(d) + "T" + d.toTimeString().slice(0, 5);
export const dayNumber = (d) => d.getDay() || 7;
export function addDays(date, delta) {
  const d = new Date(date);
  d.setDate(d.getDate() + delta);
  return d;
}
export function courseAverage(grades) {
  if (!grades.length) return null;
  return Number(
    grades.find((g) => g.final)?.score ??
      grades.reduce((sum, g) => sum + Number(g.score), 0) / grades.length,
  );
}
export function semesterAverage(grades) {
  const groups = Object.groupBy
    ? Object.groupBy(grades, (g) => g.module_id)
    : grades.reduce((acc, g) => {
        (acc[g.module_id] ??= []).push(g);
        return acc;
      }, {});
  const scores = Object.values(groups).map(courseAverage);
  return scores.length ? scores.reduce((a, b) => a + b) / scores.length : null;
}
export const gradeText = (n) =>
  n == null
    ? "—"
    : n.toLocaleString("es-CO", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      });
export const categories = {
  Observación: [],
  Masa: ["kg", "g", "mg", "µg"],
  Volumen: ["L", "mL", "µL"],
  Temperatura: ["°C", "K", "°F"],
  Tiempo: ["s", "min", "h"],
  Longitud: ["m", "cm", "mm", "µm"],
  Concentración: ["mol/L", "g/L", "mg/mL", "%"],
  pH: ["pH"],
  Conteo: ["unidades", "muestras"],
  Procedimiento: [],
  Incidencia: [],
  Reunión: [],
  Otro: [],
};
