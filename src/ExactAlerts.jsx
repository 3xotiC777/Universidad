import React, { useEffect, useState } from "react";
import { exactAllowed, exactSettings, native } from "./device.js";
import { useAction, ErrorBox } from "./ui.jsx";

export function ExactAlerts() {
  const [permitted, setPermitted] = useState(true);
  const action = useAction();
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      if (native && document.visibilityState === "visible") {
        exactAllowed()
          .then((ok) => {
            if (mounted) setPermitted(ok);
          })
          .catch(() => {});
      }
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      mounted = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  if (permitted) return null;
  return (
    <div>
      <small>
        Android puede retrasar los avisos para ahorrar batería. Activa las
        alarmas exactas para recibirlos a la hora elegida.
      </small>
      <button
        type="button"
        className="text-btn"
        disabled={action.busy}
        onClick={() => action.run(exactSettings)}
      >
        Permitir avisos a la hora exacta
      </button>
      <ErrorBox text={action.error} />
    </div>
  );
}
