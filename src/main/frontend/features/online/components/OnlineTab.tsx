import { useSyncExternalStore } from "react";
import type { OnlineController } from "../controller";
import { OnlineData } from "./OnlineData";
import { OnlineForm } from "./OnlineForm";

export interface OnlineTabProps {
  controller: OnlineController;
}

// Legacy `fragments/main-section :: online`.
export function OnlineTab({ controller }: OnlineTabProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  return (
    <>
      <header>
        <h2>Online</h2>
        <p>
          Ranked ladder activity. See{" "}
          <a href="https://sc2arcade.com/stats" target="_blank">
            sc2arcade
          </a>{" "}
          for arcade stats. Co-op and unranked ladder stats are unknown.
        </p>
        <OnlineForm
          shown={shown}
          onSubmit={(fields) => {
            void controller.showForm(fields);
          }}
        />
      </header>
      {shown !== null && <OnlineData params={shown} />}
    </>
  );
}
