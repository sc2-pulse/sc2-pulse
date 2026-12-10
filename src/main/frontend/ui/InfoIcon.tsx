import infoIconUrl from "../../resources/static/icon/misc/info.svg";
import { Tooltip } from "./Tooltip";

export interface InfoIconProps {
  /** Tooltip text; also the icon's accessible description. */
  text: string;
}

// Legacy `<img src="info.svg" class="form-icon" data-toggle="tooltip">` next to form labels.
export function InfoIcon({ text }: InfoIconProps) {
  return (
    <Tooltip content={text}>
      {(triggerProps) => (
        <img
          {...triggerProps}
          src={infoIconUrl}
          alt="?"
          aria-label={text}
          className="form-icon"
        />
      )}
    </Tooltip>
  );
}
