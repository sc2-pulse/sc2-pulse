import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProviders, type AppContext } from "./AppProviders";
import { createAppRouter } from "./router";
import { browserSessionStorage } from "../core/settings/storage";
import { preloadChartJs } from "../ui/chart/loadChartJs";
import { setupRouteScroll } from "./routeScroll";
import { afterRequests } from "./services/requestStatus";

/** Renders the app with its router into the shell's root (plan §11.3). */
export function mountApp(element: Element, context: AppContext): void {
  const router = createAppRouter(context);
  setupRouteScroll(router, context.requestStatus, browserSessionStorage());
  // Most visits show a chart (profiles open on one): ready by then, without
  // competing with the first view's data.
  const unsubscribeRendered = router.subscribe("onRendered", () => {
    unsubscribeRendered();
    afterRequests(context.requestStatus, preloadChartJs);
  });
  createRoot(element).render(
    <StrictMode>
      <AppProviders context={context}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
}
