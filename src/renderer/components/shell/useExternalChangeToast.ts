import { useEffect, useRef } from "react";
import { useToast } from "../feedback";
import type { GameId } from "../../../shared/types";

interface ExternalChangeDetail {
  game: GameId;
  reloaded: boolean;
}

/** Confirms silent reloads after config.cfg changed outside the app. Pending-edit cases are a banner. */
export function useExternalChangeToast() {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<ExternalChangeDetail>).detail;
      if (detail?.reloaded) {
        toastRef.current.show({ message: "config.cfg changed outside the app — reloaded", tone: "info" });
      }
    };
    window.addEventListener("studio:external-change", onChange);
    return () => window.removeEventListener("studio:external-change", onChange);
  }, []);
}
