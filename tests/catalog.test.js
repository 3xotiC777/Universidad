import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fold } from "../src/academic.js";
const catalog = JSON.parse(
  readFileSync(new URL("../src/data/careers.json", import.meta.url)),
);
test("Los códigos SNIES 8 y 9 separan ingeniería y ciencias naturales", () => {
  assert(
    catalog["Ingeniería y arquitectura"].map(fold).includes("ingenieria civil"),
  );
  assert(catalog["Ciencias naturales"].map(fold).includes("microbiologia"));
  assert(!catalog["Ciencias naturales"].map(fold).includes("ingenieria civil"));
});
