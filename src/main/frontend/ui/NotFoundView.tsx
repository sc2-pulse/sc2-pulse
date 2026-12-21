import { viewHead } from "../core/domain/pageHead";
import { AppLink } from "./links";
import { useRuntimeConfig } from "./runtimeConfig";

/**
 * The not-found page (plan §11.4): unknown paths and routes of missing
 * entities, which the server answers with a 404. The legacy `error/404.html`
 * look and texts.
 */
export function NotFoundView() {
  const { contextPath } = useRuntimeConfig();
  const { title, description } = viewHead("not-found");
  return (
    <section id="not-found" className="d-top-global-mild mb-3 text-center">
      <h1>{title.toUpperCase()}</h1>
      <p className="text-secondary">{description}</p>
      <AppLink href={`${contextPath}/`}>Back to home</AppLink>
    </section>
  );
}
