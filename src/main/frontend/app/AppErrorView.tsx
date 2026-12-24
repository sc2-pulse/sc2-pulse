import { reloadPage } from "../core/browser/environment";
import { useRuntimeConfig } from "../ui/runtimeConfig";

/**
 * The last resort: replaces the whole app after an error outside every
 * `ErrorBoundary`.
 */
export function AppErrorView() {
  const { contextPath } = useRuntimeConfig();
  return (
    <main id="app-error" className="d-top-global-mild mb-3 text-center">
      <h1>SOMETHING WENT WRONG</h1>
      <p className="text-secondary">
        The page can&apos;t be shown because of an error. Please reload it.
      </p>
      <button
        type="button"
        className="btn btn-primary mb-3"
        onClick={reloadPage}
      >
        Reload
      </button>
      <p>
        {/* Not an app link: the page starts over. */}
        <a href={`${contextPath}/`}>Back to home</a>
      </p>
    </main>
  );
}
