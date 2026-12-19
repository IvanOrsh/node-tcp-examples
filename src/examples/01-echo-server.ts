/**
 * 01 - A minimal TCP echo server.
 *
 * vp run echo:server
 * nc 127.0.0.1 4000   # in another terminal, then type something
 */
import net from "node:net";
import { errorCode, HOST, port } from "../lib/config.ts";

const PORT = port(4000);

const server = net.createServer((socket: net.Socket) => {
  // Runs once per client. `socket` is a net.Socket - a Duplex stream.
  console.log("client connected:", socket.remoteAddress, socket.remotePort);

  socket.setEncoding("utf8"); // receive strings instead of bytes

  socket.on("data", (chunk: string) => {
    console.log("received:", JSON.stringify(chunk));
    socket.write(`echo: ${chunk}`);
  });

  socket.on("end", () => console.log("client finished sending")); // got FIN
  socket.on("close", (hadError) => console.log("closed, hadError =", hadError));
  // Without on 'error' listener, one ECONNRESET would crash the whole process.
  socket.on("error", (error) => console.error("socket error:", errorCode(error)));
});

server.on("error", (error) => {
  console.error("server error:", errorCode(error)); // e.g. EADDRINUSE
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => console.log(`echo server listening on ${HOST}:${PORT}`));
