import test from "node:test";
import assert from "node:assert/strict";
import { courseAverage, semesterAverage } from "../src/academic.js";
import { parseSchedule } from "../src/ocr.js";

test("Una definitiva reemplaza los parciales y el promedio da el mismo peso a cada materia", () => {
  const grades = [
    { module_id: "a", score: 2 },
    { module_id: "a", score: 5, final: true },
    { module_id: "b", score: 3 },
  ];
  assert.equal(semesterAverage(grades), 4);
  assert.equal(courseAverage([]), null);
});
test("Las filas de texto conservan día y rango horario", () => {
  assert.deepEqual(
    parseSchedule([{ text: "Lunes 08:00 - 10:00 Química general" }]),
    [
      {
        title: "Química general",
        weekday: 1,
        starts: "08:00",
        ends: "10:00",
        room: "",
      },
    ],
  );
});
test("Las celdas del horario se asignan al día correcto", () => {
  const w = (text, x, y) => ({ text, x0: x, x1: x + 30, y0: y, y1: y + 10 });
  const words = [
    w("Lunes", 80, 0),
    w("Martes", 190, 0),
    w("08:00", 0, 30),
    w("10:00", 0, 60),
    w("Álgebra", 190, 30),
  ];
  assert.deepEqual(parseSchedule([{ text: "", words }]), [
    { title: "Álgebra", weekday: 2, starts: "08:00", ends: "10:00", room: "" },
  ]);
});
