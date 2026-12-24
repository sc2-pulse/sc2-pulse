import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import type { RunRequest } from "../core/services/requests";

export interface RequestMutation<TVariables> {
  /** Never rejects: the app shows a failure. True if it succeeded. */
  readonly run: (variables: TVariables) => Promise<boolean>;
  readonly isPending: boolean;
  /** Of the last run. */
  readonly variables: TVariables | undefined;
}

/**
 * A mutation as a user request: the app shows its loading status until the
 * callbacks are done, and the error dialog if it fails.
 */
export function useRequestMutation<TData, TVariables = void>(
  runRequest: RunRequest,
  options: UseMutationOptions<TData, Error, TVariables>,
): RequestMutation<TVariables> {
  const { mutateAsync, isPending, variables } = useMutation(options);
  return {
    run: (nextVariables) =>
      runRequest(async () => {
        await mutateAsync(nextVariables);
      }),
    isPending,
    variables,
  };
}
