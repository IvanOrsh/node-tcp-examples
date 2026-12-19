/** Host and port for the examples, overridable with HOST / PORT env variabnles. */
export const HOST = process.env.HOST ?? "127.0.0.1";

export function port(fallback: number): number {
  const fromEnv = Number(process.env.PORT);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : fallback;
}

/** Narrow an unknown error to a Node system error code like ECONNRESET. */
export function errorCode(error: unknown): string {
  if (error instanceof Error && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return error instanceof Error ? error.message : String(error);
}
