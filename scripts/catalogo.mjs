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
const names = [
  "Otros programas",
  "Ciencias agropecuarias",
  "Artes y diseño",
  "Educación",
  "Ciencias de la salud",
  "Ciencias sociales y humanas",
  "Economía y administración",
  "Ingeniería y arquitectura",
  "Ciencias naturales",
];
const groups = Object.fromEntries(names.map((n) => [n, []]));
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const seen = new Set();
const add = (area, name) => {
  if (name && !seen.has(fold(name))) {
    seen.add(fold(name));
    groups[names[area] || names[0]].push(name);
  }
};
for (const [area, names] of [
  [
    7,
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
    8,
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
console.log(seen.size + " programas en " + names.length + " áreas.");
