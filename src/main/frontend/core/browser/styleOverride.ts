// Page-wide style rules of settings, ported from legacy
// `Session.getStyleOverride` (`#personal-style-override`): one rule per
// selector.

const STYLE_ID = "personal-style-override";

function overrideSheet(): CSSStyleSheet | null {
  let style = document.getElementById(STYLE_ID);
  if (!(style instanceof HTMLStyleElement)) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.append(style);
  }
  return (style as HTMLStyleElement).sheet;
}

/**
 * Sets the declarations of the selector's rule; null removes it.
 *
 * @param selector as the browser serializes it, e.g. "#a, .b"
 */
export function setStyleOverride(
  selector: string,
  declarations: string | null,
): void {
  const sheet = overrideSheet();
  if (sheet === null) return;
  for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
    const rule = sheet.cssRules[i];
    if (rule instanceof CSSStyleRule && rule.selectorText === selector)
      sheet.deleteRule(i);
  }
  if (declarations !== null)
    sheet.insertRule(`${selector} {${declarations}}`, 0);
}
