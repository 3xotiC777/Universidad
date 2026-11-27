import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlarmClock,
  ArrowRight,
  Bell,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Download,
  FlaskConical,
  GraduationCap,
  House,
  Layers3,
  LogOut,
  NotebookPen,
  Plus,
  Settings2,
  Sun,
  UserRound,
  Users,
} from "lucide-react";
import { App as AndroidApp } from "@capacitor/app";
import { data, supa, pages, message } from "./api.js";
import {
  addDays,
  dateKey,
  dayNumber,
  days,
  gradeText,
  semesterAverage,
  fold,
} from "./academic.js";
import {
  allowNotifications,
  download,
  exactAllowed,
  exactSettings,
  installUpdate,
  latestVersion,
  native,
  syncNotifications,
} from "./device.js";
import { Access, ProfileForm } from "./access.jsx";
import {
  Brand,
  Dialog,
  Empty,
  ErrorBox,
  Field,
  ModuleRow,
  Notebook,
  Section,
  sectors,
  useAction,
} from "./ui.jsx";
import { Calendar, ClassRows, ScheduleForm } from "./schedule.jsx";
import { Join, ModuleDetail, NewModule } from "./module.jsx";
import "./style.css";

const navigation = [
  ["home", "Inicio", House],
  ["calendar", "Horario", CalendarDays],
  ["courses", "Materias", BookOpen],
  ["thesis", "Tesis", NotebookPen],
];
async function workspace(uid) {
  const profile = await data(
    supa.from("profiles").select("*").eq("id", uid).maybeSingle(),
  );
  if (!profile) return { profile: null };
  const [terms, enrollments] = await Promise.all([
    data(
      supa
        .from("terms")
        .select("name,starts,ends")
        .eq("user_id", uid)
        .order("starts", { ascending: false }),
    ),
    pages(() =>
      supa
        .from("memberships")
        .select("term,module_id,modules(id,title,kind,creator,objective)")
        .eq("user_id", uid)
        .order("module_id"),
    ),
  ]);
  const modules = enrollments
    .filter(
      (e) =>
        e.modules &&
        (e.term === profile.active_term || e.modules.kind === "thesis"),
    )
    .map((e) => e.modules);
  const ids = modules.map((m) => m.id);
  let classes = [],
    grades = [],
    tasks = [];
  if (ids.length) {
    [classes, grades, tasks] = await Promise.all([
      pages(() =>
        supa
          .from("classes")
          .select("id,module_id,weekday,starts,ends,room")
          .eq("user_id", uid)
          .in("module_id", ids)
          .order("starts")
          .order("id"),
      ),
      pages(() =>
        supa
          .from("grades")
          .select("id,module_id,title,score,final")
          .eq("user_id", uid)
          .in("module_id", ids)
          .order("created_at", { ascending: false })
          .order("id"),
      ),
      pages(() =>
        supa
          .from("entries")
          .select("id,module_id,title,event_at,kind,done")
          .in("module_id", ids)
          .in("kind", ["task", "reminder"])
          .eq("done", false)
          .order("event_at")
          .order("id"),
      ),
    ]);
  }
  return {
    profile,
    terms,
    term: terms.find((t) => t.name === profile.active_term),
    modules,
    classes,
    grades,
    tasks,
  };
}
function Dashboard({ state, open, go, add }) {
  const { profile, term, classes, modules, tasks, grades } = state,
    today = new Date(),
    key = dateKey(today);
  const current =
    term && key >= term.starts && key <= term.ends
      ? classes.filter((c) => c.weekday === dayNumber(today))
      : [];
  const courses = modules.filter((m) => m.kind === "course");
  return (
    <>
      <header className="greeting">
        <span className="eyebrow">
          <Sun size={15} />
          {today.toLocaleDateString("es-CO", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
        <h1>
          Hola, {profile.name.split(" ")[0]}
          <span className="accent-text">.</span>
        </h1>
      </header>
      <div className="term-cover">
        <div>
          <span className="cover-tag">
            <GraduationCap size={16} /> Mi semestre
          </span>
          <h2>{profile.active_term}</h2>
          <p>{profile.career}</p>
        </div>
        <Notebook />
      </div>
      <div className="stats">
        <button onClick={() => go("courses")}>
          <BookMarked />
          <strong>{courses.length}</strong>
          <small>Materias</small>
        </button>
        <button onClick={() => go("pending")}>
          <AlarmClock />
          <strong>{tasks.length}</strong>
          <small>Pendientes</small>
        </button>
        <button onClick={() => go("courses")}>
          <GraduationCap />
          <strong>{gradeText(semesterAverage(grades))}</strong>
          <small>Promedio / 5</small>
        </button>
      </div>
      <Section
        title="Clases de hoy"
        action="Ver horario"
        onClick={() => go("calendar")}
      >
        {current.length ? (
          <ClassRows items={current} modules={modules} open={open} />
        ) : (
          <Empty
            icon={CalendarDays}
            title={
              classes.length
                ? "Hoy tienes el día libre"
                : "Tu horario empieza aquí"
            }
            action={classes.length ? undefined : "Añadir mi horario"}
            onClick={add}
          />
        )}
      </Section>
      <Section
        title="Mis pendientes"
        action={tasks.length ? "Ver todos" : undefined}
        onClick={() => go("pending")}
      >
        {tasks.length ? (
          <Deadlines items={tasks.slice(0, 3)} modules={modules} open={open} />
        ) : (
          <p className="hint">
            <Check size={17} /> Estás al día con tus entregas.
          </p>
        )}
      </Section>
    </>
  );
}
function Deadlines({ items, modules, open }) {
  return items.map((t) => (
    <button
      key={t.id}
      className="row"
      onClick={() => open(t.module_id, t.kind)}
    >
      <span className="tile-icon peach">
        <Clock3 />
      </span>
      <span className="grow">
        <b>{t.title}</b>
        <small>
          {modules.find((m) => m.id === t.module_id)?.title} ·{" "}
          {new Date(t.event_at).toLocaleString("es-CO", {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  ));
}
function TermForm({ state, close, finish }) {
  const a = useAction();
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await a.run(async () => {
      const name = f.get("name").trim();
      if (state.terms.some((t) => t.name === name))
        throw Error("Ya tienes un semestre con ese nombre.");
      await data(
        supa
          .from("terms")
          .insert({ name, starts: f.get("starts"), ends: f.get("ends") }),
      );
      await data(
        supa
          .from("profiles")
          .update({ active_term: name })
          .eq("id", state.profile.id),
      );
      await finish();
      close();
    });
  }
  return (
    <Dialog title="Nuevo semestre" onClose={close}>
      <form onSubmit={submit}>
        <Field name="Nombre del semestre">
          <input required maxLength="60" name="name" placeholder="Ej. 2027-1" />
        </Field>
        <div className="pair">
          <Field name="Inicio">
            <input
              type="date"
              name="starts"
              required
              defaultValue={dateKey(new Date())}
            />
          </Field>
          <Field name="Fin">
            <input
              type="date"
              name="ends"
              required
              defaultValue={dateKey(addDays(new Date(), 120))}
            />
          </Field>
        </div>
        <ErrorBox text={a.error} />
        <button className="primary" disabled={a.busy}>
          Crear semestre
        </button>
      </form>
    </Dialog>
  );
}
function Account({ state, user, reload, release, checkUpdate }) {
  const [modal, setModal] = useState(""),
    [exact, setExact] = useState(true),
    [status, setStatus] = useState(""),
    a = useAction(),
    p = state.profile;
  useEffect(() => {
    if (native)
      exactAllowed()
        .then(setExact)
        .catch(() => {});
  }, []);
  return (
    <>
      <header className="page-head">
        <h1>Mi perfil</h1>
        <UserRound />
      </header>
      <div className="profile-card">
        <span className="avatar big">{p.name[0]}</span>
        <div>
          <h2>{p.name}</h2>
          <p>{p.university}</p>
          <small>{p.career}</small>
        </div>
      </div>
      <button className="secondary" onClick={() => setModal("profile")}>
        <Settings2 size={17} /> Editar mis datos
      </button>
      <Section title="Semestre">
        <Field name="Semestre activo">
          <select
            value={p.active_term}
            onChange={(e) => {
              const term = e.target.value;
              a.run(async () => {
                await data(
                  supa
                    .from("profiles")
                    .update({ active_term: term })
                    .eq("id", user.id),
                );
                await reload();
              });
            }}
          >
            {state.terms.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </select>
        </Field>
        <p className="hint">
          {state.term?.starts} — {state.term?.ends}
        </p>
        <button className="text-btn" onClick={() => setModal("term")}>
          <Plus size={16} /> Crear semestre
        </button>
      </Section>
      <Section title="Avisos y versión">
        {native ? (
          <>
            <label className="check">
              <input
                type="checkbox"
                disabled={a.busy}
                checked={p.class_alerts}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  a.run(async () => {
                    if (enabled) await allowNotifications();
                    await data(
                      supa
                        .from("profiles")
                        .update({ class_alerts: enabled })
                        .eq("id", user.id),
                    );
                    await reload();
                    setExact(await exactAllowed());
                  });
                }}
              />
              Avisarme 10 min antes de clase
            </label>
            {!exact && (
              <button className="text-btn" onClick={() => a.run(exactSettings)}>
                Permitir avisos a la hora exacta
              </button>
            )}
            <button
              className="secondary"
              disabled={a.busy}
              onClick={() =>
                a.run(async () => {
                  if (release?.available) {
                    await installUpdate(release);
                  } else {
                    const r = await checkUpdate();
                    setStatus(
                      r.available
                        ? "Hay una actualización disponible."
                        : "Tienes la última versión · " + r.current,
                    );
                  }
                })
              }
            >
              <Download size={16} />
              {release?.available
                ? "Actualizar a " + release.tag
                : "Buscar actualización"}
            </button>
            {status && (
              <p role="status" className="hint">
                {status}
              </p>
            )}
          </>
        ) : (
          <a className="secondary" href={download}>
            <Download size={17} /> Descargar la app Android
          </a>
        )}
      </Section>
      <ErrorBox text={a.error} />
      <button
        className="text-btn"
        disabled={a.busy}
        onClick={() =>
          a.run(async () => {
            await syncNotifications(null);
            await data(supa.auth.signOut({ scope: "local" }));
          })
        }
      >
        <LogOut size={16} /> Cerrar sesión
      </button>
      {modal === "profile" && (
        <Dialog title="Mis datos" onClose={() => setModal("")}>
          <ProfileForm
            user={user}
            profile={p}
            onSave={async () => {
              await reload();
              setModal("");
            }}
          />
        </Dialog>
      )}
      {modal === "term" && (
        <TermForm state={state} close={() => setModal("")} finish={reload} />
      )}
    </>
  );
}

function Student({ user }) {
  const [state, setState] = useState(null),
    [failure, setFailure] = useState(""),
    [page, setPage] = useState("home"),
    [selected, setSelected] = useState(null),
    [initialTab, setInitialTab] = useState(""),
    [modal, setModal] = useState(""),
    [tick, setTick] = useState(0),
    [release, setRelease] = useState(null),
    seq = useRef(0),
    notifyError = useRef("");
  const reload = useCallback(async () => {
    const id = ++seq.current;
    try {
      const next = await workspace(user.id);
      if (id === seq.current) {
        setState(next);
        setFailure("");
      }
    } catch (e) {
      if (id === seq.current) setFailure(message(e));
      throw e;
    }
  }, [user.id]);
  const refresh = useCallback(() => {
    reload().catch(() => {});
    setTick((n) => n + 1);
  }, [reload]);
  const checkUpdate = useCallback(async () => {
    const r = await latestVersion();
    setRelease(r);
    return r;
  }, []);
  useEffect(() => {
    refresh();
    return () => {
      seq.current++;
    };
  }, [refresh]);
  useEffect(() => {
    if (native) checkUpdate().catch(() => {});
  }, [checkUpdate]);
  useEffect(() => {
    if (!state?.profile) return;
    syncNotifications(state).catch((e) => {
      notifyError.current = message(e);
      setFailure(
        "No se pudieron sincronizar los avisos. " + notifyError.current,
      );
    });
  }, [state]);
  const ids =
    state?.modules
      ?.map((m) => m.id)
      .sort()
      .join(",") || "";
  useEffect(() => {
    let timer;
    function update() {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    }
    const focus = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", focus);
    let channel;
    if (ids) {
      channel = supa.channel("folio-" + user.id);
      for (const id of ids.split(",")) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "entries",
            filter: "module_id=eq." + id,
          },
          update,
        );
      }
      channel.subscribe();
    }
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", focus);
      if (channel) supa.removeChannel(channel);
    };
  }, [ids, user.id, refresh]);
  function go(p) {
    setPage(p);
    setSelected(null);
    setModal("");
    window.scrollTo(0, 0);
  }
  function open(id, tab = "") {
    setSelected(id);
    setInitialTab(tab);
    setModal("");
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!native) return;
    const listener = AndroidApp.addListener("backButton", () => {
      const dlg = document.querySelector("dialog[open]");
      if (dlg) {
        dlg.dispatchEvent(new Event("cancel", { cancelable: true }));
        return;
      }
      if (selected) setSelected(null);
      else if (page !== "home") go("home");
      else AndroidApp.minimizeApp();
    });
    return () => {
      listener.then((l) => l.remove());
    };
  }, [selected, page]);
  if (!state)
    return (
      <main className="loading">
        <Brand />
        {failure ? (
          <>
            <ErrorBox text={failure} />
            <button className="secondary" onClick={refresh}>
              Reintentar
            </button>
          </>
        ) : (
          <p>Abriendo tu cuaderno…</p>
        )}
      </main>
    );
  if (!state.profile)
    return (
      <div className="onboard">
        <Brand />
        <h1>Mi perfil universitario</h1>
        <p className="muted">{user.email}</p>
        <ProfileForm user={user} onSave={reload} />
        <button
          className="text-btn"
          onClick={() => supa.auth.signOut({ scope: "local" })}
        >
          Cerrar sesión
        </button>
      </div>
    );
  const { profile, modules } = state,
    active = modules.find((m) => m.id === selected),
    [CareerIcon, color] = sectors[profile.sector] || sectors["Otros programas"];
  const nav = active ? (active.kind === "thesis" ? "thesis" : "courses") : page;
  const list = modules.filter(
    (m) => m.kind === (page === "thesis" ? "thesis" : "course"),
  );
  const finish = async (id) => {
    await reload();
    open(id);
  };
  // A stable hue within the selected sector gives related careers a family resemblance.
  const shift =
    [...fold(profile.career)].reduce((n, c) => (n + c.charCodeAt(0)) % 29, 0) -
    14;
  return (
    <div
      className="app"
      style={{ "--career": color, "--shift": shift + "deg" }}
    >
      <header className="appbar">
        <button
          className="plain"
          aria-label="Inicio de Folio"
          onClick={() => go("home")}
        >
          <Brand />
        </button>
        <div className="account-chip">
          <CareerIcon size={17} />
          <span>{profile.university}</span>
          <button
            className="avatar"
            aria-label="Mi perfil"
            onClick={() => go("account")}
          >
            {profile.name[0].toUpperCase()}
          </button>
        </div>
      </header>
      <main className="content" key={active?.id || page}>
        {failure && (
          <div>
            <ErrorBox text={failure} />
            <button className="text-btn" onClick={refresh}>
              Reintentar
            </button>
          </div>
        )}
        {release?.available && page !== "account" && (
          <button className="update" onClick={() => go("account")}>
            <Download size={17} /> Actualización {release.tag} disponible{" "}
            <ChevronRight size={16} />
          </button>
        )}
        {active ? (
          <ModuleDetail
            key={active.id}
            initialTab={initialTab}
            module={active}
            state={state}
            back={() => go(active.kind === "thesis" ? "thesis" : "courses")}
            reload={reload}
            revision={tick}
          />
        ) : page === "home" ? (
          <Dashboard
            state={state}
            go={go}
            open={open}
            add={() => setModal("schedule")}
          />
        ) : page === "calendar" ? (
          <Calendar
            state={state}
            open={open}
            reload={reload}
            onAdd={() => setModal("schedule")}
          />
        ) : page === "account" ? (
          <Account
            state={state}
            user={user}
            reload={reload}
            release={release}
            checkUpdate={checkUpdate}
          />
        ) : page === "pending" ? (
          <>
            <header className="page-head">
              <h1>Mis pendientes</h1>
            </header>
            {state.tasks.length ? (
              <Deadlines items={state.tasks} modules={modules} open={open} />
            ) : (
              <Empty title="Estás al día con tus entregas" />
            )}
          </>
        ) : (
          <>
            <header className="page-head">
              <div>
                <span className="eyebrow">{profile.active_term}</span>
                <h1>{page === "thesis" ? "Mi tesis" : "Mis materias"}</h1>
              </div>
              <button
                className="icon-btn accent"
                aria-label={
                  page === "thesis" ? "Crear tesis" : "Añadir materia"
                }
                onClick={() => setModal("new")}
              >
                <Plus />
              </button>
            </header>
            {page === "courses" && (
              <div className="metric">
                <small>Promedio del semestre</small>
                <strong>
                  {gradeText(semesterAverage(state.grades))}
                  <small> / 5</small>
                </strong>
                <small>Media de las materias con nota registrada.</small>
              </div>
            )}
            {list.length ? (
              list.map((m) => (
                <ModuleRow
                  key={m.id}
                  module={m}
                  icon={page === "thesis" ? FlaskConical : CareerIcon}
                  caption={
                    m.creator === user.id
                      ? page === "thesis"
                        ? "Proyecto de tesis"
                        : "Materia del semestre"
                      : "Compartido conmigo"
                  }
                  onClick={() => open(m.id)}
                />
              ))
            ) : (
              <Empty
                icon={page === "thesis" ? FlaskConical : BookOpen}
                title={
                  page === "thesis"
                    ? "Registra el objetivo de tu tesis"
                    : "Añade tu primera materia"
                }
                action={page === "thesis" ? "Crear tesis" : "Añadir materia"}
                onClick={() => setModal("new")}
              />
            )}
            <button
              className="secondary team-join"
              onClick={() => setModal("join")}
            >
              <Users size={18} /> Unirme a un equipo
            </button>
          </>
        )}
      </main>
      <nav className="bottom-nav" aria-label="Navegación principal">
        {navigation.map(([id, name, Icon]) => (
          <button
            key={id}
            aria-current={nav === id ? "page" : undefined}
            className={nav === id ? "active" : ""}
            onClick={() => go(id)}
          >
            <Icon size={21} />
            <span>{name}</span>
          </button>
        ))}
      </nav>
      {modal === "schedule" && (
        <ScheduleForm
          state={state}
          onClose={() => setModal("")}
          onSave={reload}
        />
      )}
      {modal === "new" && (
        <NewModule
          kind={page === "thesis" ? "thesis" : "course"}
          term={profile.active_term}
          finish={finish}
          close={() => setModal("")}
        />
      )}
      {modal === "join" && (
        <Join
          term={profile.active_term}
          finish={finish}
          close={() => setModal("")}
        />
      )}
    </div>
  );
}
function Root() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    const {
      data: { subscription },
    } = supa.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) syncNotifications(null).catch(() => {});
    });
    return () => subscription.unsubscribe();
  }, []);
  return session === undefined ? (
    <main className="loading">
      <Brand />
    </main>
  ) : session ? (
    <Student key={session.user.id} user={session.user} />
  ) : (
    <Access />
  );
}
createRoot(document.getElementById("root")).render(<Root />);
