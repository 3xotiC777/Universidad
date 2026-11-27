import { ExactAlerts } from "./ExactAlerts.jsx";
import React, { useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { Field, ErrorBox, Dialog, Empty, useAction } from "./ui.jsx";
import { data, supa } from "./api.js";
import { days, addDays, dateKey, dayNumber } from "./academic.js";
import { allowNotifications, native } from "./device.js";
const blank = () => ({
  title: "",
  weekday: dayNumber(new Date()),
  starts: "08:00",
  ends: "09:00",
  room: "",
});
export function ScheduleForm({ state, onClose, onSave }) {
  const [rows, setRows] = useState([blank()]),
    [alerts, setAlerts] = useState(state.profile.class_alerts),
    [raw, setRaw] = useState(""),
    [file, setFile] = useState(null),
    [preview, setPreview] = useState(""),
    [status, setStatus] = useState(""),
    [reading, setReading] = useState(false),
    a = useAction();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  async function scan(image) {
    if (!image) return;
    setFile(image);
    setReading(true);
    setStatus("Leyendo la imagen…");
    try {
      const { readTimetable } = await import("./ocr.js");
      const result = await readTimetable(image, (n) =>
        setStatus("Leyendo · " + n + " %"),
      );
      setRaw(result.text);
      if (result.rows.length) setRows(result.rows);
      setStatus(
        result.rows.length
          ? "Revisa las materias, días y horas antes de guardar."
          : "Completa las filas con ayuda de la imagen.",
      );
    } catch {
      setStatus(
        "No se pudo leer esta foto. Puedes completar las clases a mano.",
      );
    } finally {
      setReading(false);
    }
  }
  function edit(index, field, value) {
    setRows((list) =>
      list.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    );
  }
  async function submit(e) {
    e.preventDefault();
    await a.run(async () => {
      if (rows.some((r) => !r.title.trim() || r.ends <= r.starts))
        throw Error(
          "Cada clase necesita una materia y una hora de fin posterior al inicio.",
        );
      if (alerts && native) await allowNotifications();
      await data(
        supa.rpc("save_schedule", {
          p_term: state.profile.active_term,
          p_rows: rows.map((r) => ({ ...r, title: r.title.trim() })),
        }),
      );
      if (native && alerts !== state.profile.class_alerts)
        await data(
          supa
            .from("profiles")
            .update({ class_alerts: alerts })
            .eq("id", state.profile.id),
        );
      await onSave();
      onClose();
    });
  }
  return (
    <Dialog title="Añadir al horario" onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <label className="upload">
          <Camera />
          <b>{reading ? status : "Leer foto o pantallazo"}</b>
          <input
            type="file"
            accept="image/*"
            disabled={reading || a.busy}
            onChange={(e) => scan(e.target.files[0])}
          />
        </label>
        {preview && (
          <details>
            <summary>Ver imagen original</summary>
            <img className="photo" src={preview} alt="Horario original" />
          </details>
        )}
        {!reading && status && (
          <p role="status" className="hint">
            {status}
          </p>
        )}
        {raw && (
          <details>
            <summary>Texto reconocido</summary>
            <pre>{raw}</pre>
          </details>
        )}
        {rows.map((row, i) => (
          <fieldset key={i}>
            <legend>Clase {i + 1}</legend>
            <Field name="Materia">
              <input
                required
                maxLength="140"
                value={row.title}
                onChange={(e) => edit(i, "title", e.target.value)}
                placeholder="Ej. Cálculo integral"
              />
            </Field>
            <div className="pair">
              <Field name="Día">
                <select
                  value={row.weekday}
                  onChange={(e) => edit(i, "weekday", Number(e.target.value))}
                >
                  {days.map((d, j) => (
                    <option key={d} value={j + 1}>
                      {d}
                    </option>
                  ))}
                </select>
              </Field>
              <Field name="Aula">
                <input
                  value={row.room}
                  onChange={(e) => edit(i, "room", e.target.value)}
                  placeholder="Opcional"
                />
              </Field>
            </div>
            <div className="pair">
              <Field name="Desde">
                <input
                  required
                  type="time"
                  value={row.starts}
                  onChange={(e) => edit(i, "starts", e.target.value)}
                />
              </Field>
              <Field name="Hasta">
                <input
                  required
                  type="time"
                  value={row.ends}
                  onChange={(e) => edit(i, "ends", e.target.value)}
                />
              </Field>
            </div>
            {rows.length > 1 && (
              <button
                type="button"
                className="text-btn"
                onClick={() => setRows(rows.filter((_, j) => i !== j))}
              >
                <Trash2 size={15} /> Quitar fila
              </button>
            )}
          </fieldset>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => setRows([...rows, blank()])}
        >
          <Plus size={17} /> Otra clase
        </button>
        {native ? (
          <label className="check">
            <input
              type="checkbox"
              checked={alerts}
              onChange={(e) => setAlerts(e.target.checked)}
            />
            <Bell size={18} /> Avisarme 10 min antes de cada clase
          </label>
        ) : (
          <small>
            En Android puedes activar avisos 10 minutos antes de clase.
          </small>
        )}
        {native && alerts && <ExactAlerts />}
        <ErrorBox text={a.error} />
        <button disabled={a.busy || reading} className="primary">
          {a.busy ? "Guardando…" : "Guardar horario"}
        </button>
      </form>
    </Dialog>
  );
}
export function ClassRows({ items, modules, open, remove }) {
  return (
    <div className="class-list">
      {items.map((c) => (
        <div key={c.id} className="class-row">
          <time>
            {c.starts.slice(0, 5)}
            <small>{c.ends.slice(0, 5)}</small>
          </time>
          <button onClick={() => open(c.module_id)}>
            <b>{modules.find((m) => m.id === c.module_id)?.title}</b>
            <small>
              {c.room ? (
                <>
                  <MapPin size={13} />
                  {c.room}
                </>
              ) : (
                "Ver materia"
              )}
            </small>
          </button>
          {remove && (
            <button
              className="icon-btn"
              aria-label="Quitar clase del horario"
              onClick={() => remove(c)}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
export function Calendar({ state, open, onAdd, reload }) {
  const [date, setDate] = useState(new Date()),
    [toRemove, setToRemove] = useState(null),
    a = useAction();
  const start = addDays(date, 1 - dayNumber(date)),
    inTerm =
      state.term &&
      dateKey(date) >= state.term.starts &&
      dateKey(date) <= state.term.ends;
  const items = inTerm
    ? state.classes.filter((c) => c.weekday === dayNumber(date))
    : [];
  return (
    <>
      <header className="page-head">
        <div>
          <span className="eyebrow">{state.profile.active_term}</span>
          <h1>Mi horario</h1>
        </div>
        <button
          className="icon-btn accent"
          aria-label="Añadir clases"
          onClick={onAdd}
        >
          <Plus />
        </button>
      </header>
      <div className="calendar-panel">
        <div className="week-head">
          <button
            className="icon-btn"
            aria-label="Semana anterior"
            onClick={() => setDate(addDays(date, -7))}
          >
            <ChevronLeft />
          </button>
          <b>
            {date.toLocaleDateString("es-CO", {
              month: "long",
              year: "numeric",
            })}
          </b>
          <button
            className="icon-btn"
            aria-label="Semana siguiente"
            onClick={() => setDate(addDays(date, 7))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="week">
          {days.map((d, i) => {
            const day = addDays(start, i);
            return (
              <button
                key={d}
                className={dayNumber(date) === i + 1 ? "current" : ""}
                onClick={() => setDate(day)}
                aria-label={d + " " + dateKey(day)}
              >
                <small>{d.slice(0, 2)}</small>
                <b>{day.getDate()}</b>
              </button>
            );
          })}
        </div>
      </div>
      <div className="section-head">
        <h2>
          {days[dayNumber(date) - 1]} {date.getDate()}
        </h2>
        <button className="text-btn" onClick={() => setDate(new Date())}>
          Hoy
        </button>
      </div>
      {items.length ? (
        <ClassRows
          items={items}
          modules={state.modules}
          open={open}
          remove={setToRemove}
        />
      ) : (
        <Empty
          icon={CalendarDays}
          title={
            inTerm
              ? "Día libre de clases"
              : "Esta fecha está fuera del semestre"
          }
          action="Añadir clases"
          onClick={onAdd}
        />
      )}
      {toRemove && (
        <Dialog title="Quitar esta clase" onClose={() => setToRemove(null)}>
          <p>
            Se quitará este bloque semanal. La materia y sus apuntes seguirán
            disponibles.
          </p>

          <ErrorBox text={a.error} />
          <button
            className="primary"
            disabled={a.busy}
            onClick={() =>
              a.run(async () => {
                await data(supa.from("classes").delete().eq("id", toRemove.id));
                await reload();
                setToRemove(null);
              })
            }
          >
            Quitar bloque
          </button>
        </Dialog>
      )}
    </>
  );
}
