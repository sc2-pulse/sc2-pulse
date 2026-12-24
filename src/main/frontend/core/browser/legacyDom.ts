// DOM helpers of the public util bundle (`Util`, `ElementUtil`), kept as they
// are for its external users. App code uses ui/ components instead.

/** `Util.getFormData`: the ladder form by default. */
export function getFormData(form?: HTMLFormElement | null): FormData {
  const element = form ?? document.getElementById("form-ladder");
  if (!(element instanceof HTMLFormElement))
    throw new TypeError("No form element");
  return new FormData(element);
}

/** `Util.scrollIntoViewById`; throws without such element. */
export function scrollIntoViewById(id: string): void {
  const element = document.getElementById(id);
  if (element === null) throw new TypeError("No element with id " + id);
  element.scrollIntoView();
}

/** `Util.isMobile`: the touch point count, or touch event support. */
export function isMobile(): number | boolean {
  return navigator.maxTouchPoints || "ontouchstart" in document.documentElement;
}

/** `Util.formatDateTimes`: formats `.datetime-iso` texts once. */
export function formatDateTimes(dateTimeFormat: Intl.DateTimeFormat): void {
  for (const element of document.querySelectorAll(".datetime-iso")) {
    element.textContent = dateTimeFormat.format(new Date(element.textContent));
    element.classList.remove("datetime-iso");
  }
}

/** `ElementUtil.createIcoFontElement`. */
export function createIcoFontElement(
  name: string,
  title?: string | null,
  className?: string | null,
  attributes?: Iterable<readonly [string, string]> | null,
): HTMLSpanElement {
  const element = document.createElement("span");
  if (className != null) element.setAttribute("class", className);
  element.classList.add("icofont-" + name);
  element.setAttribute("title", title == null || title === "" ? name : title);
  if (attributes != null)
    for (const [attribute, value] of attributes)
      element.setAttribute(attribute, value);
  return element;
}
