import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProviders, type AppContext } from "./AppProviders";
import { createAppRouter } from "./router";
import { browserSessionStorage } from "../core/settings/storage";
import { setupRouteScroll } from "./routeScroll";

/** Renders the app with its router into the shell's root (plan §11.3). */
export function mountApp(element: Element, context: AppContext): void {
  const router = createAppRouter(context);
  setupRouteScroll(router, context.requestStatus, browserSessionStorage());
  createRoot(element).render(
    <StrictMode>
      <AppProviders context={context}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
}
