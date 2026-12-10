import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library registers this itself only with Vitest globals enabled.
afterEach(() => {
  cleanup();
});
