import { createContext, useContext, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  EMPTY_ENTITY_BUFFER,
  type EntityBuffer,
  type EntityBufferState,
} from "../core/buffer/entityBuffer";

const EntityBufferContext = createContext<EntityBuffer | null>(null);

export interface EntityBufferProviderProps {
  buffer: EntityBuffer;
  children?: ReactNode;
}

/** Provides the page's entity buffer; every island shares one. */
export function EntityBufferProvider({
  buffer,
  children,
}: EntityBufferProviderProps) {
  return <EntityBufferContext value={buffer}>{children}</EntityBufferContext>;
}

export function useEntityBuffer(): EntityBuffer {
  const buffer = useContext(EntityBufferContext);
  if (buffer === null) {
    throw new Error("The entity buffer needs a EntityBufferProvider");
  }
  return buffer;
}

/** The buffer's items; the server renders an empty buffer (page memory). */
export function useEntityBufferState(): EntityBufferState {
  const buffer = useEntityBuffer();
  return useSyncExternalStore(
    buffer.subscribe,
    buffer.getState,
    () => EMPTY_ENTITY_BUFFER,
  );
}
