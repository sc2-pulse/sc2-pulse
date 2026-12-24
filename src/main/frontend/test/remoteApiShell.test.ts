import { expect, it } from "vitest";
import { runtimeConfigSchema } from "../core/config/runtimeConfig";
import { SHELL_CONFIG } from "../dev/shell";

it("gives the app a valid runtime config", () => {
  expect(runtimeConfigSchema.safeParse(SHELL_CONFIG).error).toBeUndefined();
});
