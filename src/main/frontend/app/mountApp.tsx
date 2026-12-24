import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { AppProviders, type AppContext } from "./AppProviders";
import { createAppRouter } from "./router";
import { reportPageError } from "../core/browser/environment";
import { browserSessionStorage } from "../core/settings/storage";
import { preloadChartJs } from "../ui/chart/loadChartJs";
import { setupRouteScroll } from "./routeScroll";
import { afterRequests } from "./services/requestStatus";

// Errors an error boundary caught; React only logs them by default.
function reportCaughtError(
  error: unknown,
  { componentStack }: { componentStack?: string | undefined },
) {
  console.error("Failed to render", componentStack);
  reportPageError(error);
}

/** Renders the app with its router into the shell's root. */
export function mountApp(element: Element, context: AppContext): Root {
  const router = createAppRouter(context);
  setupRouteScroll(router, context.requestStatus, browserSessionStorage());
  // Most visits show a chart (profiles open on one): ready by then, without
  // competing with the first view's data.
  const unsubscribeRendered = router.subscribe("onRendered", () => {
    unsubscribeRendered();
    afterRequests(context.requestStatus, preloadChartJs);
  });
  const root = createRoot(element, { onCaughtError: reportCaughtError });
  root.render(
    <StrictMode>
      <AppProviders context={context}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  );
  return root;
}
