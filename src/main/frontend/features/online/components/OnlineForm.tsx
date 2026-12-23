import { useEffect, useRef } from "react";
import { formDataParams } from "../../../core/domain/urls";
import { inclusiveDate, ONLINE_PERIODS, type OnlineParams } from "../model";

export interface OnlineFormProps {
  /** The URL's period, or the default one; the form follows it. */
  period: OnlineParams;
  /** The submitted fields, not validated yet. */
  onSubmit: (fields: URLSearchParams) => void;
}

// Uncontrolled like the legacy form: the values are read on submit.
export function OnlineForm({
  period: { to, period },
  onSubmit,
}: OnlineFormProps) {
  const dateRef = useRef<HTMLInputElement>(null);
  const periodRef = useRef<HTMLSelectElement>(null);
  // Updated in place, not remounted: the submit button keeps its focus.
  useEffect(() => {
    if (dateRef.current === null || periodRef.current === null) return;
    dateRef.current.value = inclusiveDate(to);
    periodRef.current.value = period;
  }, [to, period]);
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
            defaultValue={inclusiveDate(to)}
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
            defaultValue={period}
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
