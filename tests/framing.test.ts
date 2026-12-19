import { describe, expect, it } from "vite-plus/test";
import {
  createFrameDecoder,
  createLineDecoder,
  encodeFrame,
  FrameTooLargeError,
} from "../src/lib/framing.ts";

describe("createLineDecoder", () => {
  it("splits chunks into lines regardless of chunk boundaries", () => {
    const lines: string[] = [];
    const decode = createLineDecoder((line) => lines.push(line));
    decode("hel");
    decode("lo\nwor");
    decode("ld\r\nlast-without-newline");
    expect(lines).toEqual(["hello", "world"]);
  });

  it("rejects a line that grows past the limit", () => {
    const decode = createLineDecoder(() => {}, 8);
    expect(() => decode("0123456789")).toThrow(FrameTooLargeError);
  });
});

describe("length-prefixed frames", () => {
  it("round-trips messages split at every possible byte", () => {
    const messages = [{ a: 1 }, { b: "ü€ unicode" }, [1, 2, 3]];
    const bytes = Buffer.concat(messages.map(encodeFrame));

    // Feed the stream one byte at a time: the worst case TCP could give us.
    const received: unknown[] = [];
    const decode = createFrameDecoder((msg) => received.push(msg));
    for (let i = 0; i < bytes.length; i++) decode(bytes.subarray(i, i + 1));

    expect(received).toEqual(messages);
  });

  it("handles several frames glued into one chunk", () => {
    const received: unknown[] = [];
    const decode = createFrameDecoder((m) => received.push(m));
    decode(Buffer.concat([encodeFrame("x"), encodeFrame("y"), encodeFrame("z")]));
    expect(received).toEqual(["x", "y", "z"]);
  });

  it("rejects frames that announce an oversized body", () => {
    const decode = createFrameDecoder(() => {}, 16);
    expect(() => decode(encodeFrame("a".repeat(100)))).toThrow(FrameTooLargeError);
  });
});
