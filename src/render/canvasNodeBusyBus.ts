import { createContext } from "react";

/** Per-node busy token. Only the shell for that id subscribes. */
export type CanvasNodeBusyBus = {
  subscribe: (nodeId: string, onStoreChange: () => void) => () => void;
  getSnapshot: (nodeId: string) => number;
};

export const CanvasNodeBusyBusContext = createContext<CanvasNodeBusyBus | null>(null);
