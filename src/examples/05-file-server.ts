/**
 * 05 - Streaming a file to each cleint with pipeline() (automatic backpressure).
 *   vp run file:server
 *   nc 127.0.0.1 4002 > copy.bin
 *
 * Serves the file given as the first argument (defaults to package.json).
 */
import net from "node:net";
import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import { errorCode, HOST, port } from "../lib/config.ts";

const PORT = port(4002);
const FILE = process.argv[2] ?? "package.json";

const server = net.createServer((socket) => {
  // Read the address now: once the socket is closed, remotePort is undefined.
  const client = `${socket.remoteAddress}:${socket.remotePort}`;

  // pipeline() pauses reading the file whenever the socket's buffer is full,
  // and destroys both streams if either side fails.
  pipeline(fs.createReadStream(FILE), socket)
    .then(() => console.log(`sent ${FILE} to ${client}`))
    .catch((error: unknown) => console.error("transfer failed:", errorCode(error)));
});

server.listen(PORT, HOST, () => console.log(`serving ${FILE} on ${HOST}:${PORT}`));
