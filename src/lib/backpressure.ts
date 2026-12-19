import { once } from "node:events";
import type { Writable } from "node:stream";

/**
 * Writes chunks one after another, respecting backpressure.
 *
 * `write()` returns `false` when Node's buffer is full. Instead of piling more
 * data into memory, we wait for `'drain'` before writing the next chunk.
 */
export async function writeAll(stream: Writable, chunks: Iterable<Buffer | string>): Promise<void> {
  for (const chunk of chunks) {
    if (stream.destroyed) throw new Error("Stream was destroyed while writing");
    if (!stream.write(chunk)) {
      // Rejects if the stream emits 'error' while we wait.
      await once(stream, "drain");
    }
  }
}
