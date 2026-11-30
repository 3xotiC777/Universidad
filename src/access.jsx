import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  Mail,
} from "lucide-react";
import { Brand, Field, ErrorBox, Mascot, useAction, sectors } from "./ui.jsx";
import { data, supa, website } from "./api.js";
import { download, native, latestVersion, installUpdate } from "./device.js";

import { dateKey, addDays, fold } from "./academic.js";

export function Access() {
  const [mode, setMode] = useState("login"),
    [show, setShow] = useState(false),
    [notice, setNotice] = useState(""),
    a = useAction();
  const signup = mode === "signup";
  const [release, setRelease] = useState(null);
  useEffect(() => {
    if (native)
      latestVersion()
        .then(setRelease)
        .catch(() => {});
  }, []);
  function switchMode(mode) {
    setMode(mode);
    setNotice("");
    a.setError("");
  }
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await a.run(async () => {
      const email = f.get("email").trim(),
        password = f.get("password");
      if (signup) {
        const result = await data(
          supa.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: website },
          }),
        );
        if (!result.session)
          setNotice(
            "Revisa tu correo, confirma tu cuenta y vuelve a Entreclase para entrar.",
          );
      } else await data(supa.auth.signInWithPassword({ email, password }));
    });
  }
  return (
    <main className="access">
      <div className="welcome">
        <Brand />
        <div className="welcome-grid" />
        <div className="welcome-title">
          <span className="tag">
            <GraduationCap size={16} /> Mi universidad
          </span>
          <h1>
            Tu semestre,
            <br />
            <em>en orden.</em>
          </h1>
        </div>
        <Mascot />
      </div>
      <div className="access-main">
        <div className="access-inner">
          {release?.available && (
            <button
              className="update"
              disabled={a.busy}
              onClick={() => a.run(() => installUpdate(release))}
            >
              <Download size={16} /> Actualizar a {release.tag}
            </button>
          )}
          <div className="tabs">
            <button
              className={!signup ? "selected" : ""}
              onClick={() => switchMode("login")}
            >
              Iniciar sesión
            </button>
            <button
              className={signup ? "selected" : ""}
              onClick={() => switchMode("signup")}
            >
              Crear cuenta
            </button>
          </div>
          <h2>{signup ? "Abre tu cuaderno" : "Qué bueno verte"}</h2>
          <p className="muted">
            {signup
              ? "Crea tu cuenta para elegir tu carrera."
              : "Entra a tu horario, tus materias y tu tesis."}
          </p>
          <form onSubmit={submit}>
            <Field name="Correo electrónico">
              <input
                name="email"
                type="email"
                placeholder="tu@universidad.edu"
                required
                autoComplete="email"
              />
            </Field>
            <Field name="Contraseña">
              <span className="password">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  placeholder={
                    signup ? "Al menos 8 caracteres" : "Tu contraseña"
                  }
                  minLength={signup ? 8 : 1}
                  required
                  autoComplete={signup ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  aria-label={show ? "Ocultar contraseña" : "Ver contraseña"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </span>
            </Field>
            <ErrorBox text={a.error} />
            {notice && (
              <p className="notice" role="status">
                <Mail />
                {notice}
              </p>
            )}
            <button className="primary" disabled={a.busy}>
              {a.busy
                ? "Un momento…"
                : signup
                  ? "Crear cuenta"
                  : "Entrar a Entreclase"}
              <ArrowRight size={18} />
            </button>
          </form>
          {!native && (
            <a className="download" href={download}>
              <Download size={16} /> Descargar para Android
            </a>
          )}
        </div>
      </div>
    </main>
  );
}

export function ProfileForm({ user, profile, term, onSave }) {
  const [sector, setSector] = useState(
      profile?.sector || "Ingeniería y arquitectura",
    ),
    [career, setCareer] = useState(profile?.career || ""),
    a = useAction();
  const now = new Date(),
    defaultTerm = now.getFullYear() + "-" + (now.getMonth() < 6 ? "1" : "2");
  const [catalog, setCatalog] = useState({}),
    [suggest, setSuggest] = useState(false);
  useEffect(() => {
    import("./data/careers.json").then((m) => setCatalog(m.default));
  }, []);
  const matches = (catalog[sector] || [])
    .filter((s) => fold(s).includes(fold(career)))
    .slice(0, 15);
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await a.run(async () => {
      const active = profile?.active_term || f.get("term").trim();
      if (!profile) {
        await data(
          supa
            .from("terms")
            .upsert({
              user_id: user.id,
              name: active,
              starts: f.get("starts"),
              ends: f.get("ends"),
            }),
        );
      }
      await data(
        supa
          .from("profiles")
          .upsert({
            id: user.id,
            name: f.get("name").trim(),
            university: f.get("university").trim(),
            sector,
            career: career.trim(),
            active_term: active,
          }),
      );
      await onSave();
    });
  }
  return (
    <form onSubmit={submit} className="form-stack">
      <Field name="Tu nombre">
        <input
          name="name"
          required
          maxLength="100"
          defaultValue={profile?.name}
          autoComplete="given-name"
        />
      </Field>
      <Field name="Universidad">
        <input
          name="university"
          required
          maxLength="160"
          defaultValue={profile?.university}
          placeholder="Nombre de tu universidad"
        />
      </Field>
      <Field name="Área de estudio">
        <select
          value={sector}
          onChange={(e) => {
            setSector(e.target.value);
            setCareer("");
          }}
        >
          {Object.keys(sectors).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field name="Carrera">
        <input
          value={career}
          autoComplete="off"
          onFocus={() => setSuggest(true)}
          onBlur={() => setTimeout(() => setSuggest(false), 180)}
          onChange={(e) => {
            setCareer(e.target.value);
            setSuggest(true);
          }}
          required
          maxLength="160"
          placeholder="Busca o escribe tu carrera"
        />
      </Field>
      {suggest && matches.length > 0 && (
        <div className="suggestions" aria-label="Carreras sugeridas">
          {matches.map((s) => (
            <button
              key={s}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setCareer(s);
                setSuggest(false);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {!profile && (
        <>
          <Field name="Semestre">
            <input
              name="term"
              required
              maxLength="60"
              defaultValue={defaultTerm}
            />
          </Field>
          <div className="pair">
            <Field name="Inicio">
              <input
                type="date"
                name="starts"
                required
                defaultValue={dateKey(now)}
              />
            </Field>
            <Field name="Fin">
              <input
                type="date"
                name="ends"
                required
                defaultValue={dateKey(addDays(now, 120))}
              />
            </Field>
          </div>
        </>
      )}
      <ErrorBox text={a.error} />
      <button className="primary" disabled={a.busy}>
        {a.busy
          ? "Guardando…"
          : profile
            ? "Guardar perfil"
            : "Empezar mi semestre"}
        <ArrowRight size={18} />
      </button>
    </form>
  );
}
