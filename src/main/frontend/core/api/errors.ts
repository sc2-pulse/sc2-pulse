/** A response with a status the caller didn't accept. */
export class ApiError extends Error {
  readonly status: number;
  /** Parsed JSON error body (e.g. problem details), raw text otherwise. */
  readonly body: unknown;

  constructor(status: number, statusText: string, body: unknown) {
    // Legacy message format, user-visible in error dialogs.
    super(`${String(status)} ${statusText}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * The backend was updated after this page was loaded. Uncached responses of
 * another application version may not match the loaded frontend code.
 */
export class ApiVersionChangedError extends Error {
  readonly serverVersion: string;

  constructor(serverVersion: string) {
    super("API version has changed");
    this.name = "ApiVersionChangedError";
    this.serverVersion = serverVersion;
  }
}
