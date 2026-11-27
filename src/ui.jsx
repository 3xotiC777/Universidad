import React, { useEffect, useRef, useState } from "react";
import {
  Atom,
  Code2,
  FlaskConical,
  Microscope,
  Scale,
  Music2,
  HeartPulse,
  Sprout,
  Calculator,
  Landmark,
  PencilRuler,
  Brain,
  Dna,
  Cog,
  Zap,
  BookOpen,
  Briefcase,
  Building2,
  ChevronRight,
  CircleAlert,
  Compass,
  GraduationCap,
  Leaf,
  Palette,
  Plus,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { message } from "./api.js";
export const sectors = {
  "Ingeniería y arquitectura": [Building2, "#44349e"],
  "Ciencias naturales": [Atom, "#046b65"],
  "Ciencias sociales y humanas": [Users, "#85422a"],
  "Ciencias de la salud": [Stethoscope, "#9b3761"],
  "Economía y administración": [Briefcase, "#265392"],
  "Artes y diseño": [Palette, "#9a397c"],
  Educación: [GraduationCap, "#9a4915"],
  "Ciencias agropecuarias": [Leaf, "#42672e"],
  "Otros programas": [Compass, "#564a82"],
};
const careerIcons = [
  [/sistemas|software|informatica|computacion|datos/, Code2],
  [/quimica|farmacia/, FlaskConical],
  [/microbiologia|bacteriologia/, Microscope],
  [/biologia|biotecnologia|genetica/, Dna],
  [/derecho|jurisprudencia/, Scale],
  [/musica/, Music2],
  [/medicina|enfermeria|fisioterapia/, HeartPulse],
  [/ambiental|agronom|forestal/, Sprout],
  [/contaduria|matematica|estadistica/, Calculator],
  [/economia|finanzas/, Landmark],
  [/arquitectura|diseno/, PencilRuler],
  [/psicologia/, Brain],
  [/mecanica|mecatronica|industrial/, Cog],
  [/electrica|electronica/, Zap],
];
export function careerTheme(sector, career) {
  const [fallback, color] = sectors[sector] || sectors["Otros programas"];
  const name = career.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const icon =
    careerIcons.find(([pattern]) => pattern.test(name))?.[1] || fallback;
  return [icon, color];
}
export function Brand() {
  return (
    <span className="brand">
      <img src="/folio.svg" width="34" height="34" alt="" />
      Folio<span className="brand-dot">.</span>
    </span>
  );
}
export function Field({ name, children }) {
  return (
    <label className="field">
      <span>{name}</span>
      {React.Children.map(children, (child) =>
        React.isValidElement(child) &&
        ["input", "select", "textarea"].includes(child.type)
          ? React.cloneElement(child, { "aria-label": name })
          : child,
      )}
    </label>
  );
}
export function ErrorBox({ text }) {
  return text ? (
    <p role="alert" className="error">
      <CircleAlert size={17} />
      {text}
    </p>
  ) : null;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false);
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cerrar"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Empty({ icon: Icon = BookOpen, title, action, onClick }) {
  return (
    <div className="empty">
      <Icon size={27} />
      <p>{title}</p>
      {action && (
        <button className="text-btn" onClick={onClick}>
          <Plus size={16} />
          {action}
        </button>
      )}
    </div>
  );
}
export function ModuleRow({ module, icon: Icon = BookOpen, onClick, caption }) {
  return (
    <button className="row" onClick={onClick}>
      <span className="tile-icon">
        <Icon />
      </span>
      <span className="grow">
        <b>{module.title}</b>
        <small>{caption}</small>
      </span>
      <ChevronRight size={19} />
    </button>
  );
}
export function Section({ title, action, onClick, children }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {action && (
          <button className="text-btn" onClick={onClick}>
            {action}
            <ChevronRight size={15} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
export function Notebook() {
  return (
    <div className="notebook-art" aria-hidden="true">
      <div className="book-shadow"></div>
      <div className="book-cover">
        <i className="book-tab t1"></i>
        <i className="book-tab t2"></i>
        <i className="book-tab t3"></i>
        <div className="binding">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="book-label">
          <strong>Folio.</strong>
          <i></i>
          <i></i>
        </div>
        <span className="book-orbit">✳</span>
      </div>
      <div className="pencil"></div>
    </div>
  );
}
