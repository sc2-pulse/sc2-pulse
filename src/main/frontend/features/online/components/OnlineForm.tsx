import { useEffect, useRef, useState } from "react";
import { formDataParams } from "../../../core/domain/urls";
import { currentIsoDateString } from "../../../core/time/clock";
import {
  DEFAULT_ONLINE_PERIOD,
  inclusiveDate,
  ONLINE_PERIODS,
  type OnlineParams,
} from "../model";

export interface OnlineFormProps {
  /** The shown period; the form follows it (legacy history restoration). */
  shown: OnlineParams | null;
  /** The submitted fields, validated by the controller. */
  onSubmit: (fields: URLSearchParams) => void;
}

// Uncontrolled like the legacy form: the values are read on submit.
export function OnlineForm({ shown, onSubmit }: OnlineFormProps) {
  const dateRef = useRef<HTMLInputElement>(null);
  const periodRef = useRef<HTMLSelectElement>(null);
  // Today (UTC, like legacy `valueAsNumber = Date.now()`) on first render.
  const [initialDate] = useState(() =>
    shown === null ? currentIsoDateString() : inclusiveDate(shown.to),
  );
  // Updated in place, not remounted: the submit button keeps its focus.
  useEffect(() => {
    if (
      shown === null ||
      dateRef.current === null ||
      periodRef.current === null
    )
      return;
    dateRef.current.value = inclusiveDate(shown.to);
    periodRef.current.value = shown.period;
  }, [shown]);
  return (
    <form
      id="form-online"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(formDataParams(new FormData(event.currentTarget)));
      }}
    >
      <div className="form-row">
        <div className="col-md-2 mb-3" />
        <div className="col-md-4 mb-3">
          <input
            ref={dateRef}
            type="date"
            className="form-control text-center"
            id="online-to"
            name="to"
            aria-label="Last day"
            required
            defaultValue={initialDate}
          />
        </div>
        <div className="col-md-4 mb-3">
          <select
            ref={periodRef}
            id="online-period"
            className="form-control text-center"
            name="period"
            aria-label="Period"
            required
            defaultValue={shown?.period ?? DEFAULT_ONLINE_PERIOD}
          >
            {ONLINE_PERIODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-2 mb-3" />
        <div className="col-md-12 mb-3">
          <button className="btn btn-primary mb-3" type="submit">
            <span>Show</span>
          </button>
        </div>
      </div>
    </form>
  );
}
