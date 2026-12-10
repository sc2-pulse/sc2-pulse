import filterIconUrl from "../../resources/static/icon/misc/filter.svg";
import infoIconUrl from "../../resources/static/icon/misc/info.svg";
import { Tooltip } from "./Tooltip";

export interface InfoIconProps {
  /** Tooltip text; also the icon's accessible description. */
  text: string;
  /** Legacy form labels use "form-icon" (the default), headers none (null). */
  className?: string | null | undefined;
  /** Legacy form labels use "?", headers the text. */
  alt?: string | undefined;
}

function TooltipIcon({
  src,
  text,
  className,
  alt,
}: InfoIconProps & { src: string }) {
  return (
    <Tooltip content={text}>
      {(triggerProps) => (
        <img
          {...triggerProps}
          src={src}
          alt={alt ?? text}
          aria-label={text}
          className={className ?? undefined}
        />
      )}
    </Tooltip>
  );
}

// Legacy `<img src="info.svg" class="form-icon" data-toggle="tooltip">` next to form labels.
export function InfoIcon({
  text,
  className = "form-icon",
  alt = "?",
}: InfoIconProps) {
  return (
    <TooltipIcon
      src={infoIconUrl}
      text={text}
      className={className}
      alt={alt}
    />
  );
}

// Legacy `<img src="filter.svg" data-toggle="tooltip">`: filters that don't apply.
export function FilterIcon({ text, className, alt }: InfoIconProps) {
  return (
    <TooltipIcon
      src={filterIconUrl}
      text={text}
      className={className}
      alt={alt}
    />
  );
}
