/**
 * Message framing helpers.
 *
 * TCP is a byte stream: `'data'` events do not line up with `write()` calls.
 * These helpers turn the stream back into whole messages.
 */

/** Default limit for a single message, so a client cannot make us buffer forever. */
export const DEFAULT_MAX_MESSAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export class FrameTooLargeError extends Error {
  constructor(
    readonly size: number,
    readonly limit: number,
  ) {
    super(`Frame of ${size} bytes exceeds the limit of ${limit} bytes`);
    this.name = "FrameTooLargeError";
  }
}

// ---------------------------------------------------------------------------
// a) Newline-delimited text
// ---------------------------------------------------------------------------

/**
 * Returns a `'data'` handler that splits incoming text into lines.
 * Use it with `socket.setEncoding('utf8')`, or pass Buffers (decoded as UTF-8).
 */
export function createLineDecoder(
  onLine: (line: string) => void,
  maxLineBytes = 64 * 1024, // 64 KB
): (chunk: string | Buffer) => void {
  let buffer = "";
  return (chunk) => {
    buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");
    let index: number;
    while ((index = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, index).replace(/\r$/, ""); // tolerate CRLF (telnet)
      buffer = buffer.slice(index + 1);
      onLine(line);
    }
    if (Buffer.byteLength(buffer) > maxLineBytes)
      throw new FrameTooLargeError(Buffer.byteLength(buffer), maxLineBytes);
  };
}

// ---------------------------------------------------------------------------
// b) Length-prefixed JSON: [4-byte big-endian length][UTF-8 JSON body]
// ---------------------------------------------------------------------------

const HEADER_BYTES = 4;

export function encodeFrame(message: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(message), "utf8");
  const header = Buffer.alloc(HEADER_BYTES);
  header.writeUInt32BE(body.length);
  return Buffer.concat([header, body]);
}

/**
 * Returns a `'data'` handler that reassembles length-prefixed JSON frames.
 * Do NOT call `socket.setEncoding()` when using this: it needs raw Buffers.
 */
export function createFrameDecoder<T = unknown>(
  onMessage: (message: T) => void,
  maxMessageBytes = DEFAULT_MAX_MESSAGE_BYTES,
): (chunk: Buffer) => void {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= HEADER_BYTES) {
      const length = buffer.readUInt32BE(0);
      if (length > maxMessageBytes) {
        throw new FrameTooLargeError(length, maxMessageBytes);
      }
      if (buffer.length < HEADER_BYTES + length) break; // wait for the rest
      const body = buffer.subarray(HEADER_BYTES, HEADER_BYTES + length);
      buffer = buffer.subarray(HEADER_BYTES + length);
      onMessage(JSON.parse(body.toString("utf8")) as T);
    }
  };
}
