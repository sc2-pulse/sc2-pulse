import { createContext, useContext, type ReactNode } from "react";
import type { RuntimeConfig } from "../core/config/runtimeConfig";

const RuntimeConfigContext = createContext<RuntimeConfig | null>(null);

export interface RuntimeConfigProviderProps {
  config: RuntimeConfig;
  children?: ReactNode;
}

/** Provides the page shell's runtime config (plan §6.7); one per app or island root. */
export function RuntimeConfigProvider({
  config,
  children,
}: RuntimeConfigProviderProps) {
  return <RuntimeConfigContext value={config}>{children}</RuntimeConfigContext>;
}

export function useRuntimeConfig(): RuntimeConfig {
  const config = useContext(RuntimeConfigContext);
  if (config === null)
    throw new Error("useRuntimeConfig needs a RuntimeConfigProvider");
  return config;
}
