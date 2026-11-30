import React, { useCallback, useEffect, useRef, useState } from "react";
import { App } from "@capacitor/app";
import { Dialog, ErrorBox } from "./ui.jsx";
import { message } from "./api.js";
import { latestVersion, native, updateDevice } from "./device.js";

export function useAndroidUpdates() {
  const [release, setRelease] = useState(null);
  const [active, setActive] = useState(!document.hidden);
  const pending = useRef(null);
  const lastCheck = useRef(0);

  const checkUpdate = useCallback(() => {
    if (!pending.current) {
      lastCheck.current = Date.now();
      pending.current = latestVersion().then((next) => {
        if (next.available) setRelease(next);
        return next;
      }).finally(() => { pending.current = null; });
    }
    return pending.current;
  }, []);

  useEffect(() => {
    if (!native) return;
    const checkOnEntry = () => {
      // Returning from Android settings or the installer also resumes the app.
      if (Date.now() - lastCheck.current >= 60_000) checkUpdate().catch(() => {});
    };
    const listener = App.addListener("appStateChange", ({ isActive }) => {
      setActive(isActive);
      if (isActive) checkOnEntry();
    });
    const whenOnline = () => {
      if (!document.hidden) checkUpdate().catch(() => {});
    };
    window.addEventListener("online", whenOnline);
    checkOnEntry();
    return () => {
      listener.then((handle) => handle.remove());
      window.removeEventListener("online", whenOnline);
    };
  }, [checkUpdate]);

  return { release, checkUpdate, active, dismiss: () => setRelease(null) };
}

export function StartupUpdate({ release, active, onClose }) {
  const { tag, sha256 } = release;
  const [stage, setStage] = useState("download");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const opening = useRef(false);

  function fail(reason) {
    setError(message(reason));
    setStage("error");
  }

  useEffect(() => {
    let current = true;
    updateDevice.prepareUpdate({ tag, sha256 }).then(
      () => { if (current) setStage("ready"); },
      (e) => { if (current) fail(e); },
    );
    return () => { current = false; };
  }, [tag, sha256, attempt]);

  useEffect(() => {
    if (stage !== "ready" || !active || opening.current) return;
    opening.current = true;
    updateDevice.openUpdate({ sha256 }).then(({ status }) => {
      // If Android just paused us, the next foreground event will try again.
      if (status !== "inactive") setStage(status);
    }).catch(fail).finally(() => { opening.current = false; });
  }, [stage, active, sha256]);

  async function allowInstall() {
    setStage("settings");
    try {
      const { granted } = await updateDevice.requestInstallPermission();
      setStage(granted ? "ready" : "permission");
    } catch (e) { fail(e); }
  }

  return (
    <Dialog title={"Actualizar Entreclase a " + tag.slice(1)} onClose={onClose}>
      <p role="status">
        {stage === "download" && "Descargando y verificando la actualización…"}
        {stage === "ready" && "Abriendo el instalador de Android…"}
        {(stage === "permission" || stage === "settings") &&
          "La actualización está descargada. Permite que Entreclase instale aplicaciones y vuelve para continuar."}
        {stage === "opened" && "La actualización está lista. Confirma la instalación en Android."}
      </p>
      <ErrorBox text={error} />
      {stage === "permission" && <button className="primary" onClick={allowInstall}>Permitir instalación</button>}
      {stage === "opened" && <button className="primary" onClick={() => setStage("ready")}>Abrir instalador</button>}
      {stage === "error" && (
        <button className="primary" onClick={() => {
          setError("");
          setStage("download");
          setAttempt((n) => n + 1);
        }}>Reintentar</button>
      )}
      <button className="text-btn" onClick={onClose}>Ahora no</button>
    </Dialog>
  );
}
