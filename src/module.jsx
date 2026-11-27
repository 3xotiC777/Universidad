import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  Copy,
  FilePenLine,
  FlaskConical,
  GraduationCap,
  ImagePlus,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { supa, data, saveEntry, message } from "./api.js";
import { categories, courseAverage, gradeText, localTime } from "./academic.js";
import { allowNotifications, native } from "./device.js";
import { Dialog, Empty, ErrorBox, Field, useAction } from "./ui.jsx";
const labels = {
  task: "Trabajos",
  note: "Apuntes",
  grade: "Notas",
  progress: "Avances",
  log: "Bitácora",
  reminder: "Recordatorios",
};
const single = {
  task: "trabajo",
  note: "apunte",
  grade: "calificación",
  progress: "avance",
  log: "registro",
  reminder: "recordatorio",
};
const pretty = (d) =>
  new Date(d).toLocaleString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function NewModule({ kind, term, finish, close }) {
  const a = useAction();
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await a.run(async () => {
      const id = await data(
        supa.rpc("make_module", {
          p_kind: kind,
          p_title: f.get("title").trim(),
          p_term: term,
          p_objective: f.get("objective") || "",
        }),
      );
      await finish(id);
    });
  }
  return (
    <Dialog
      title={kind === "thesis" ? "Crear tesis" : "Añadir materia"}
      onClose={close}
    >
      <form className="form-stack" onSubmit={submit}>
        <Field name="Título">
          <input name="title" maxLength="140" required />
        </Field>
        {kind === "thesis" && (
          <Field name="Objetivo">
            <textarea name="objective" required maxLength="4000" />
          </Field>
        )}
        <ErrorBox text={a.error} />
        <button disabled={a.busy} className="primary">
          Guardar
        </button>
      </form>
    </Dialog>
  );
}
export function Join({ term, finish, close }) {
  const a = useAction();
  async function submit(e) {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code").trim();
    await a.run(async () => {
      if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(code))
        throw Error("Revisa el código que te compartieron.");
      const id = await data(
        supa.rpc("join_team", { p_code: code, p_term: term }),
      );
      await finish(id);
    });
  }
  return (
    <Dialog title="Unirme a un equipo" onClose={close}>
      <form className="form-stack" onSubmit={submit}>
        <Field name="Código de invitación">
          <input name="code" placeholder="Pega el código del equipo" required />
        </Field>
        <ErrorBox text={a.error} />
        <button className="primary" disabled={a.busy}>
          Unirme
        </button>
      </form>
    </Dialog>
  );
}
function Team({ module, owner, close }) {
  const [code, setCode] = useState(""),
    [copied, setCopied] = useState(false),
    a = useAction();
  return (
    <Dialog title="Equipo de trabajo" onClose={close}>
      <p>
        Quienes se unan podrán leer los registros del módulo y añadir los suyos.
        Las calificaciones son personales.
      </p>
      {owner ? (
        <>
          {code ? (
            <>
              <Field name="Código válido durante 48 horas">
                <input
                  readOnly
                  value={code}
                  onFocus={(e) => e.target.select()}
                />
              </Field>
              <button
                className="secondary"
                onClick={() =>
                  a.run(async () => {
                    await navigator.clipboard.writeText(code);
                    setCopied(true);
                  })
                }
              >
                <Copy size={17} />
                {copied ? "Copiado" : "Copiar código"}
              </button>
            </>
          ) : (
            <button
              className="primary"
              disabled={a.busy}
              onClick={() =>
                a.run(async () =>
                  setCode(
                    await data(supa.rpc("team_code", { p_module: module.id })),
                  ),
                )
              }
            >
              <Users size={18} /> Generar invitación
            </button>
          )}
          <small>Un código nuevo reemplaza al anterior.</small>
        </>
      ) : (
        <p>El creador del módulo administra las invitaciones.</p>
      )}
      <ErrorBox text={a.error} />
    </Dialog>
  );
}
function EntryForm({ kind, module, user, close, finish }) {
  const a = useAction(),
    [category, setCategory] = useState("Observación"),
    [file, setFile] = useState(null);
  const due = kind === "task" || kind === "reminder",
    isGrade = kind === "grade";
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await a.run(async () => {
      if (isGrade) {
        await data(
          supa.from("grades").insert({
            module_id: module.id,
            title: f.get("title").trim(),
            score: Number(f.get("score")),
            final: f.get("type") === "final",
          }),
        );
      } else {
        if (due && native) await allowNotifications().catch(() => {});
        await saveEntry(
          {
            module_id: module.id,
            kind,
            title: f.get("title").trim(),
            body: f.get("body") || "",
            event_at: new Date(f.get("date")).toISOString(),
            category: kind === "log" ? category : "",
            quantity: f.get("quantity") ? Number(f.get("quantity")) : null,
            unit: f.get("unit") || "",
          },
          file,
          user,
        );
      }
      await finish();
      close();
    });
  }
  return (
    <Dialog title={"Añadir " + single[kind]} onClose={close}>
      <form onSubmit={submit} className="form-stack">
        <Field name="Título">
          <input
            name="title"
            maxLength={isGrade ? 140 : 180}
            required
            placeholder={
              kind === "log"
                ? "Ej. Pesaje de la muestra A"
                : "Nombre del registro"
            }
          />
        </Field>
        {isGrade ? (
          <>
            <Field name="Tipo">
              <select name="type">
                <option value="partial">Parcial</option>
                <option value="final">Definitiva</option>
              </select>
            </Field>
            <Field name="Calificación de 0 a 5">
              <input
                name="score"
                type="number"
                min="0"
                max="5"
                step=".01"
                required
              />
            </Field>
          </>
        ) : (
          <>
            <Field
              name={due ? "Fecha y hora del recordatorio" : "Fecha y hora"}
            >
              <input
                type="datetime-local"
                name="date"
                defaultValue={localTime(
                  new Date(Date.now() + (due ? 3600000 : 0)),
                )}
                required
              />
            </Field>
            {kind === "log" && (
              <>
                <Field name="Tipo de registro">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {Object.keys(categories).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </Field>
                {categories[category].length > 0 && (
                  <div className="pair">
                    <Field name="Medición">
                      <input
                        type="number"
                        step="any"
                        required
                        name="quantity"
                      />
                    </Field>
                    <Field name="Unidad">
                      <select key={category} name="unit">
                        {categories[category].map((unit) => (
                          <option key={unit}>{unit}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                )}
              </>
            )}
            <Field name="Descripción">
              <textarea
                name="body"
                maxLength="16000"
                placeholder="Escribe los detalles…"
              />
            </Field>
            <label className="upload compact">
              <ImagePlus size={20} />
              {file ? file.name : "Adjuntar foto"}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files[0])}
              />
            </label>
            {due && native && (
              <small>
                Android usa el permiso de notificaciones para los recordatorios
                de tu agenda.
              </small>
            )}
          </>
        )}
        <ErrorBox text={a.error} />
        <button className="primary" disabled={a.busy}>
          {a.busy ? "Guardando…" : "Guardar " + single[kind]}
        </button>
      </form>
    </Dialog>
  );
}
function EntryPhoto({ path }) {
  const [url, setUrl] = useState(""),
    a = useAction();
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      <img className="photo" src={url} alt="Foto adjunta al registro" />
    </a>
  ) : (
    <>
      <button
        className="text-btn"
        onClick={() =>
          a.run(async () =>
            setUrl(
              (
                await data(
                  supa.storage.from("folio-photos").createSignedUrl(path, 600),
                )
              ).signedUrl,
            ),
          )
        }
      >
        <Camera size={16} /> Ver foto
      </button>
      <ErrorBox text={a.error} />
    </>
  );
}

export function ModuleDetail({
  module,
  state,
  back,
  reload,
  revision,
  initialTab,
}) {
  const thesis = module.kind === "thesis",
    sections = thesis
      ? ["progress", "log", "reminder"]
      : ["task", "note", "grade"];
  const [tab, setTab] = useState(
      sections.includes(initialTab) ? initialTab : sections[0],
    ),
    [modal, setModal] = useState(""),
    [page, setPage] = useState(0),
    [entries, setEntries] = useState([]),
    [loading, setLoading] = useState(true),
    [readError, setReadError] = useState(""),
    [retry, setRetry] = useState(0),
    [deleting, setDeleting] = useState(null),
    a = useAction();
  const grades = state.grades.filter((g) => g.module_id === module.id),
    owner = state.profile.id === module.creator;
  useEffect(() => {
    let active = true;
    if (tab === "grade") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setReadError("");
    data(
      supa
        .from("entries")
        .select(
          "id,author,title,body,event_at,quantity,unit,category,done,photo",
        )
        .eq("module_id", module.id)
        .eq("kind", tab)
        .order("event_at", { ascending: false })
        .order("id")
        .range(page * 25, page * 25 + 25),
    )
      .then((r) => {
        if (active) setEntries(r);
      })
      .catch((e) => {
        if (active) setReadError(message(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, module.id, page, revision, retry]);
  async function finish() {
    setRetry((n) => n + 1);
    await reload();
  }
  async function remove() {
    await a.run(async () => {
      await data(
        supa
          .from(tab === "grade" ? "grades" : "entries")
          .delete()
          .eq("id", deleting.id),
      );
      if (deleting.photo)
        await data(supa.storage.from("folio-photos").remove([deleting.photo]));
      setDeleting(null);
      await finish();
    });
  }
  return (
    <>
      <div className="toolbar">
        <button className="text-btn" onClick={back}>
          <ArrowLeft size={17} /> Volver
        </button>
        <button className="pill" onClick={() => setModal("team")}>
          <Users size={16} /> Equipo
        </button>
      </div>
      <div className="module-head">
        <span className="eyebrow">
          {thesis ? "Mi tesis" : "Mi materia"} · {state.profile.active_term}
        </span>
        <h1>{module.title}</h1>
        {thesis && (
          <>
            <h3>Objetivo</h3>
            <p>{module.objective || "Añade el objetivo de tu tesis."}</p>
            {owner && (
              <button
                className="text-btn"
                onClick={() => setModal("objective")}
              >
                <FilePenLine size={16} /> Editar objetivo
              </button>
            )}
          </>
        )}
      </div>
      <div className="tabs detail-tabs">
        {sections.map((s) => (
          <button
            key={s}
            className={tab === s ? "selected" : ""}
            onClick={() => {
              setTab(s);
              setPage(0);
              setEntries([]);
            }}
          >
            {labels[s]}
          </button>
        ))}
      </div>
      <div className="section-head">
        <h2>{labels[tab]}</h2>
        <button className="pill" onClick={() => setModal("entry")}>
          <Plus size={17} /> Añadir
        </button>
      </div>
      <ErrorBox text={a.error} />
      {tab === "grade" ? (
        <>
          <div className="metric">
            <small>Promedio de la materia</small>
            <strong>
              {gradeText(courseAverage(grades))} <small>/ 5</small>
            </strong>
            <small>La definitiva reemplaza el promedio de parciales.</small>
          </div>
          {grades.map((g) => (
            <div className="row" key={g.id}>
              <span className="score">{gradeText(g.score)}</span>
              <span className="grow">
                <b>{g.title}</b>
                <small>{g.final ? "Definitiva" : "Parcial"}</small>
              </span>
              <button
                className="icon-btn"
                aria-label="Eliminar calificación"
                onClick={() => setDeleting(g)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </>
      ) : loading ? (
        <p className="hint">Cargando registros…</p>
      ) : readError ? (
        <>
          <ErrorBox text={readError} />
          <button className="secondary" onClick={() => setRetry((n) => n + 1)}>
            Reintentar
          </button>
        </>
      ) : entries.length ? (
        <>
          {entries.slice(0, 25).map((r) => (
            <article className="entry" key={r.id}>
              <div className="entry-top">
                <small>
                  {pretty(r.event_at)} ·{" "}
                  {r.author === state.profile.id ? "Tú" : "Equipo"}
                </small>
                {r.author === state.profile.id && (
                  <button
                    className="icon-btn"
                    aria-label="Eliminar registro"
                    onClick={() => setDeleting(r)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
              <h3>{r.title}</h3>
              {r.category && (
                <span className="pill stat">
                  {r.category}
                  {r.quantity != null ? " · " + r.quantity + " " + r.unit : ""}
                </span>
              )}
              {r.body && <p className="body-text">{r.body}</p>}
              {r.photo && <EntryPhoto path={r.photo} />}
              {(tab === "task" || tab === "reminder") && (
                <button
                  className={"pill " + (r.done ? "done" : "")}
                  disabled={a.busy}
                  onClick={() =>
                    a.run(async () => {
                      await data(
                        supa
                          .from("entries")
                          .update({ done: !r.done })
                          .eq("id", r.id),
                      );
                      await finish();
                    })
                  }
                >
                  <Check size={14} />
                  {r.done ? "Completado" : "Marcar completado"}
                </button>
              )}
            </article>
          ))}
          {entries.length > 25 && (
            <button className="secondary" onClick={() => setPage(page + 1)}>
              Página siguiente
            </button>
          )}
        </>
      ) : (
        <Empty
          title={"Aún no hay " + labels[tab].toLowerCase()}
          action={"Añadir " + single[tab]}
          onClick={() => setModal("entry")}
        />
      )}
      {tab !== "grade" && page > 0 && (
        <button className="text-btn" onClick={() => setPage(page - 1)}>
          Página anterior
        </button>
      )}
      {modal === "entry" && (
        <EntryForm
          kind={tab}
          module={module}
          user={state.profile.id}
          close={() => setModal("")}
          finish={finish}
        />
      )}
      {modal === "team" && (
        <Team module={module} owner={owner} close={() => setModal("")} />
      )}
      {modal === "objective" && (
        <Dialog title="Objetivo de la tesis" onClose={() => setModal("")}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("objective");
              a.run(async () => {
                await data(
                  supa
                    .from("modules")
                    .update({ objective: value })
                    .eq("id", module.id),
                );
                await finish();
                setModal("");
              });
            }}
          >
            <Field name="Objetivo">
              <textarea
                name="objective"
                defaultValue={module.objective}
                maxLength="4000"
                required
              />
            </Field>
            <ErrorBox text={a.error} />
            <button className="primary" disabled={a.busy}>
              Guardar objetivo
            </button>
          </form>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="Eliminar registro" onClose={() => setDeleting(null)}>
          <p>¿Eliminar «{deleting.title}»?</p>
          <ErrorBox text={a.error} />
          <button className="primary" disabled={a.busy} onClick={remove}>
            Eliminar
          </button>
        </Dialog>
      )}
    </>
  );
}
