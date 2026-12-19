## TCP (overview)

- Stands for Transport Control Protocol
- **Stream based Layer 4 protocol**
- **Ability to address processes in a host using ports**
- "Controls" (flow control; congestion control) the transmission unlike UDP which is a firehose
- Connection based (Requires handshake)
- All protocols are built on top of TCP (or UDP)

---

TCP **use cases**:

- Reliable communication
- Remote shell
- Database connections
- Web communications
- Any bidirectional communication

---

TCP Connection:

- Must create a connection to send data
- Connection is identified by 4 properties
  - SourceIP - SourcePort
  - DestinationIP - DestinationPort (`http://` - port 80 by default, port 443 for https)
- Represented by a socket on both client and server
- Requires a 3-way TCP handshake

---

_about socket_

**Socket**:

- Is mainly an operating-system (OS) concept: it's the kernel object your program uses as its handle on one end of a network conversation

**Two meanings of "socket"**:

1. In TCP theory (RFC 793 definition): a socket is **an address, meaning an IP address plus port**, such as `93.184.216.34:443`. A TCP connection is identified by a pair of these, which gives the **4-tuple**: (`client IP`, `client port`, `server IP`, `server port`).

2. In practice (the OS / programming sense): a socket is **an object inside the kernel that represents one endpoint of communication**. Your program gets a handle to it and reads and writes through it. When developers say "open a socket", this is the meaning they have in mind.

TCP itself runs **inside the operating system kernel**, not in your program.

The kernel handles the handshake, retransmissions, ordering, acknowledgements and congestion control.

Your application can't touch packets directly, so it needs a way to tell the kernel "give me a connection to that server" and "here are some bytes to send". The socket is that interface.

When you create a socket, the kernel allocates a data structure that holds:

- the local and remote addresses and ports,
- the TCP state (`LISTEN`, `SYN_SENT`, `ESTABLISHED`, `TIME_WAIT`, ...),
- a **send buffer** and a **receive buffer**,
- sequence numbers, window sizes, timers and so on.

Your program only gets a small handle to it. On Linux and macOS that handle is a **file descriptor** (just an integer, like the ones for open files, which is why you can `read()` / `write()` on it). On Windows it's a `SOCKET` handle from the Winsock API.

The standard programming interface is the **Berkley (BSD) sockets API**, created in 4.2BSD Unix in 1983. Almost every OS copies it, and almost every language wraps it.

**The lifecycle, in system calls**:

Server side:

```c
int s = socket(AF_INET, SOCK_STREAM, 0); // ask kernel for a TCP socket
bind(s, addr, ...);                      // attach it to IP:port, e.g. 0.0.0.0:8080
listen(s, 128);                          // mark it as a listening socket
int c = accept(s, ...);                  // wait for a client; return a NEW socket
read(c, buf, n); write(c, buf, n);       // talk to that client
close(c);
```

Client side:

```c
int s = socket(AF_INET, SOCK_STREAM, 0);
connect(s, server_addr, ...);   // kernel performs the 3-way handshake
write(s, ...); read(s, ...);
close(s);
```

A key detail:

- A server has **one listening socket** (bound to port 8080 and never used for data), and **`accept()` creates a new connected socket for each client**.
- All those connected sockets share local port 8080, and the kernel tells them apart by the full 4-tuple. That's how one port can serve thousands of clients at once.

**What `read()` and `write()` actually do**:

- `write()` doesn't send anything onto the network directly. It **copies your bytes into the kernel's send buffer** and returns. The kernel transmits them when TCP allows, and resends them if needed.
- `read()` **takes bytes from the receive buffer**, which the kernel has already filled, put in order and acknowledged. If it's empty, `read()` blocks (or returns "would block").

This is also why TCP is a **byte stream with no message boundaries**: two `write)` calls of 100 bytes each may show up as one `read()` of 200 bytes, or as three reads of different sizes. Protocols like HTTP have to define their own framing (headers, `Content-Length`, chunked encoding).

You rarely call `socket()` yourself, but everything is built on it:

- Node's `net.Socket`, Python's `socket` module, Go's `net.Conn` and Java's `Socket` are thin wrappers over the OS API.
- Node's event loop (via libuv), Nginx and similar servers use **non-blocking sockets** which `epoll` (Linux), `kqueue` (macOS/BSD) or IOCP (Windows). That lets one thread watch thousands of sockets and handle whichever is ready.
- The error "too many open files" on a busy server often means you're run out of **file descriptors**, which usually means too many sockets.
- Tools like `ss -tanp` or `netstat` list the kernel's socket table, with each socket's state and 4 tuple.

---

**TCP Composition**

- Stream of **segments**
- Segments are sequenced and ordered
- Segments are acknowledged
- Lost segments are retransmitted
- Segments != Messages

---

**Connection Establishment**

- App1 on 10.0.0.1 want to send data to AppX on 10.0.0.2
- App1 sends SYN to AppX to synchronize sequence numbers
- AppX sends SYN/ACK to synchronize its sequence numbers
- App1 ACKs AppX SYN
- Three way handshake

```
Three-way handshake

on 10.0.0.1
App1 port: 5555
App2 port: 7712
App3 port: 2222

on 10.0.0.2
AppX port: 22  (ssh)
AppY port: 443 (https)
AppZ port: 80  (http)

App1 wants to connect to AppX:

What you see below is the IP packet with TCP segment inside

          +-------------------------------------+
          |        +--------------+             |
          | IP     | TCP segment  |             |
          | packet +--------------+             |
          +-------------------------------------+
        SourceIP  SourcePort    DestPort  DestIp


10.0.0.1  +---->---+--->--+-->----+->--+---->---+ 10.0.0.2
      >>  |10.0.0.1| 5555 |  SYN  | 22 |10.0.0.2| >>        SYN segment
          +---->---+--->--+-->----+->--+---->---+

          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |SYN/ACK|5555|10.0.0.1| <<        ACK segment
          +----<---+---<--+--<----+-<--+----<---+

          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  ACK  | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+


10.0.0.1:5555                                    10.0.0.1:5555
10.0.0.2:22                                      10.0.0.2:22

File descriptor                                  File descriptor

```

---

**Sending Data**

- App1 sends data to AppX
- App1 encapsulates the data in a segment and sends it
- AppX acknowledges the segment
- Hint: can App1 sends new segment before ack of old segment arrives?

```
10.0.0.1  +---->---+--->--+-->----+->--+---->---+ 10.0.0.2
      >>  |10.0.0.1| 5555 |  ls   | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+

          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  ACK  |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+
```

---

**Acknowledgment**

- App1 sends segment 1, 2, and 3 to AppX
- AppX acknowledges all of them with a single ACK 3

```
10.0.0.1  +---->---+--->--+-->----+->--+---->---+ 10.0.0.2
      >>  |10.0.0.1| 5555 |  seq1 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  seq2 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  seq3 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+



          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  ACK3 |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+
```

```
Generating ACK's:
    Queue out-of-order segments            4.2.2.20 | |x| | | |
    Process all Q'd before send ACK        4.2.2.20 |x| | | | |
    Send ACK for out-of-order segment      4.2.2.21 | | |x| | |
    Delayed ACK's                          4.2.3.2  | |x| | | |
        Delay < 0.5 seconds                4.2.3.2  |x| | | | |
        Every 2nd full-sized segment ACK'd 4.2.3.2  |x| | | | |
    Receiver SWS-Avoidance Algorithm       4.2.3.3  |x| | | | |
    ...
```

---

**Lost data**

- App1 sends segment 1, 2, and 3 to AppX
- Seg3 is lost, AppX acknowledges 3
- App1 re-sends Seq3

```
10.0.0.1  +---->---+--->--+-->----+->--+---->---+ 10.0.0.2
      >>  |10.0.0.1| 5555 |  seq1 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  seq2 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  seq3 | 22 |10.0.0.2| LOST
          +---->---+--->--+-->----+->--+---->---+

          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  ACK2 |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  seq3 | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  ACK3 |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+

```

---

**Closing Connection**

- App1 wants to close the connection
- App1 sends FIN, AppX ACK
- AppX sends FIN, App1 ACK
- Four-way handshake

```
10.0.0.1  +---->---+--->--+-->----+->--+---->---+ 10.0.0.2
      >>  |10.0.0.1| 5555 |  FIN  | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+
          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  ACK  |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+
          +----<---+---<--+--<----+-<--+----<---+
      <<  |10.0.0.2|   22 |  FIN  |5555|10.0.0.1| <<
          +----<---+---<--+--<----+-<--+----<---+
          +---->---+--->--+-->----+->--+---->---+
      >>  |10.0.0.1| 5555 |  ACK  | 22 |10.0.0.2| >>
          +---->---+--->--+-->----+->--+---->---+

```

---

**TCP Pros**:

- Guaranteed delivery
- Flow control and congestion control
- Ordered packets; no corruption or app level work

<br>

**TCP Cons**:

- Large header overhead compared to UDP
- Considered high latency for certain workloads (Slow start / congestion / acks)
- Does too much at a low level (hence QUICK)
  - Single connection to send multiple streams of data (HTTP requests)
  - Stream 1 has nothing to do with Stream 2
  - Both Stream 1 and Stream 2 packets must arrive
