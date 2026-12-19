import * as React from "react";
import type { Toast } from "@/components/ui/toast";

type ToasterToast = React.ComponentPropsWithoutRef<typeof Toast> & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
};

const TOAST_LIMIT = 3;
const TOAST_REMOVE_DELAY = 5000;

type State = { toasts: ToasterToast[] };
const listeners: Array<(s: State) => void> = [];
let memoryState: State = { toasts: [] };
let count = 0;

function dispatch(next: State) {
  memoryState = next;
  listeners.forEach((l) => l(memoryState));
}

function dismiss(id: string) {
  dispatch({ toasts: memoryState.toasts.filter((t) => t.id !== id) });
}

export function toast(props: Omit<ToasterToast, "id">) {
  const id = String(++count);
  dispatch({
    toasts: [{ ...props, id, open: true, onOpenChange: (o: boolean) => !o && dismiss(id) }, ...memoryState.toasts].slice(0, TOAST_LIMIT),
  });
  setTimeout(() => dismiss(id), TOAST_REMOVE_DELAY);
  return { id, dismiss: () => dismiss(id) };
}

export function useToast() {
  const [state, setState] = React.useState<State>(memoryState);
  React.useEffect(() => {
    listeners.push(setState);
    return () => {
      const i = listeners.indexOf(setState);
      if (i > -1) listeners.splice(i, 1);
    };
  }, []);
  return { ...state, toast, dismiss };
}
