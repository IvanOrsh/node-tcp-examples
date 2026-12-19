/**
 * 02 - A minimal TCP client for the echo server.
 *
 *   vp run echo:server   # terminal 1
 *   vp run echo:client   # terminal 2
 */
import net from "node:net";
import { errorCode, HOST, port } from "../lib/config.ts";

const PORT = port(4000);

const socket = net.connect({ host: HOST, port: PORT }, () => {
  console.log("connected"); // the 3-way handshake is done
  socket.write("hello\n");
  // Send FIN after a moment: "I'm done writing". We can still read the reply.
  setTimeout(() => socket.end(), 200);
});

socket.setEncoding("utf8");
socket.on("data", (data: string) => console.log("server says:", JSON.stringify(data)));
socket.on("end", () => console.log("server closed its side"));
socket.on("error", (error) => console.error("error:", errorCode(error))); // ECONNREFUSED…
socket.on("close", () => console.log("closed"));
