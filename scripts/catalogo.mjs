import { writeFile, mkdir } from "node:fs/promises";
const url = new URL("https://www.datos.gov.co/resource/5wck-szir.json");
url.search = new URLSearchParams({
  $select: "id_area,programa_acad_mico",
  $where: "id_nivel=1",
  $group: "id_area,programa_acad_mico",
  $limit: "50000",
});
const res = await fetch(url);
if (!res.ok) throw Error(await res.text());
const records = await res.json();
const areas = {
  0: "Otros programas",
  1: "Ciencias agropecuarias",
  2: "Artes y diseño",
  3: "Educación",
  4: "Ciencias de la salud",
  5: "Ciencias sociales y humanas",
  6: "Economía y administración",
  8: "Ingeniería y arquitectura",
  9: "Ciencias naturales",
};
const groups = Object.fromEntries(
  Object.values(areas).map((area) => [area, []]),
);
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const seen = new Set();
const add = (area, name) => {
  if (name && !seen.has(fold(name))) {
    seen.add(fold(name));
    groups[areas[area] || areas[0]].push(name);
  }
};
for (const [area, names] of [
  [
    8,
    [
      "Ingeniería de sistemas",
      "Ingeniería ambiental",
      "Ingeniería de software",
      "Ingeniería biomédica",
      "Inteligencia artificial",
      "Ingeniería de datos",
    ],
  ],
  [
    9,
    [
      "Biología",
      "Matemáticas",
      "Estadística",
      "Química",
      "Física",
      "Ciencia de datos",
    ],
  ],
  [5, ["Psicología", "Antropología", "Sociología", "Derecho"]],
  [6, ["Administración de empresas", "Contaduría pública", "Economía"]],
  [4, ["Medicina", "Enfermería", "Fisioterapia"]],
  [2, ["Diseño gráfico", "Música"]],
  [1, ["Medicina veterinaria", "Agronomía"]],
])
  for (const name of names) add(area, name);
records.sort((a, b) => Number(!Number(a.id_area)) - Number(!Number(b.id_area)));
for (const row of records) {
  const name = row.programa_acad_mico
    ?.trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es");
  if (name) add(row.id_area, name[0].toLocaleUpperCase("es") + name.slice(1));
}
if (seen.size < 150) throw Error("El catálogo de origen está incompleto.");
for (const items of Object.values(groups))
  items.sort((a, b) => a.localeCompare(b, "es"));
await mkdir("src/data", { recursive: true });
await writeFile("src/data/careers.json", JSON.stringify(groups));
console.log(
  seen.size + " programas en " + Object.keys(areas).length + " áreas.",
);
