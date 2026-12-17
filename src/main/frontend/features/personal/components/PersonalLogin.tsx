import { useMyAccountData } from "../../../ui/myAccount";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { PersonalController } from "../controller";

export interface PersonalLoginProps {
  controller: PersonalController;
}

/**
 * The personal tab when signed out (legacy `.login-anonymous`,
 * `fragments/main-section :: login`); nothing when signed in.
 */
export function PersonalLogin({ controller }: PersonalLoginProps) {
  const { contextPath, battleNetGlobalLoginEnabled } = useRuntimeConfig();
  const data = useMyAccountData();
  if (data !== null) return null;
  return (
    <>
      <h3>Log in</h3>
      <div>
        <ul className="d-flex flex-center-wrap-gap list-unstyled">
          {battleNetGlobalLoginEnabled && (
            <li>
              <a
                className="btn btn-outline-primary"
                href={`${contextPath}/oauth2/authorization/sc2-lg-us`}
              >
                BattleNet Global
              </a>
            </li>
          )}
        </ul>
        <ul className="d-inline-block">
          <li>Easy access to your stats</li>
          <li>Create a personal ladder out of your favourite players</li>
          <li>Link and share 3rd party services</li>
        </ul>
        {controller.oauthError && (
          <div className="text-danger font-weight-bold">
            The authentication attempt failed. It can happen sometimes when
            Blizzard asks you to accept updated terms. Please retry the auth.
          </div>
        )}
      </div>
    </>
  );
}
