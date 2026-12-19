## OSI Model

Open Systems Interconnection Model

- Why do we need a communication model?
  - Agnostic application
    - Without a standard model, your application must have knowledge of the underlying network medium
    - Imagine if you have to author different version of your apps so that it works on WiFi, Ethernet, LTE, fiber, etc
  - Network Equipment Management
    - Without a standard model, upgrading network equipment becomes difficult
  - Decoupled Innovation
    - Innovations can be done in each layer separately without affecting the rest of the models

---

7 Layers; each describe a specific networking component:

- Layer 7 - Application - HTTP / FTP / gRPC
- Layer 6 - Presentation - Encoding, Serialization
- Layer 5 - Session - Connection establishment, TLS
- Layer 4 - Transport - UDP / TCP
- Layer 3 - Network - IP
- Layer 2 - Data link - Frames, Mac address Ethernet
- Layer 1 - Physical - Electric signals, fiber or radio waves

---

An Example: sending a POST request to an HTTPS webpage:

1. Layer 7 - Application: POST request with JSON data to HTTPS server
2. Layer 6 - Presentation: serialize JSON to flat byte strings
3. Layer 5 - Session: request to establish TCP connection / TLS
4. Layer 4 - Transport: send SYN request to target port 443
5. Layer 3 - Network: SYN is placed an IP packet(s); the source / dest IPs are added
6. Layer 2 - Data link: each packet goes into a single frame; the source / dest MAC addresses are added
7. Layer 1 - Physical: each frame becomes a string of bits which is converted into either a radio signal (WiFi_), electric signal (Ethernet), or light (fiber)

Receiver computer receives the POST request the other way around:

1. Layer 1 - Physical: radio, electric or light is received and converted into digital bits
2. Layer 2 - Data link: the bits from Layer 1 are assembled into frames
3. Layer 3 - Network: the frames from Layer 2 are assembled into IP packets
4. Layer 4 - Transport:
   - The IP packets from Layer 3 are assembled into TCP segments
   - Deals with Congestion control / flow control / retransmission in case of TCP
   - If Segment is SYN we don't need to go further into more layers as we are still processing the connection request
5. Layer 5 - Session:
   - The connection session is established or identified
   - We only arrive at this layer when necessary (three way handshake is done)
6. Layer 6 - Presentation: deserialize flat bytes strings back to JSON for the app to consume
7. Layer 7 - Application: application understands the JSON POST request and your express json or apache request; receive event is triggered

```
 Client                           Server ^
|                                        |
| +-------------+       +-------------+  |
| | Application |       | Application |  |
| +-------------+       +-------------+  |
| | Presentation|       | Presentation|  ^
| +-------------+       +-------------+  |
| | Session     |       | Session     |  ^                |
| +-------------+       +-------------+  |                |
| | Transport   |       | Transport   |  | Segment  SPORT V  DPORT
| +-------------+       +-------------+  |                |
| | Network     |       | Network     |  | Packet   SIP   V  DIP
| +-------------+       +-------------+  |                |
| | Data link   |       | Data link   |  ^ Frame    SMAC  V  DMAC
| +-------------+       +-------------+  |
| | Physical    |       | Physical    |  ^
| +-------------+       +-------------+  |
|________> >_______________> >___________|

S - source
D - destination

```

- We don't have to go through all these layers every time.

- Typical Switch: Physical + Data link layers
- Typical Router: Physical + Data link + Network Layers

- Layer 4 Proxy, Firewall:
  - Transport
  - Network
  - Data link
  - Physical

- Layer 7 Load Balancer / CDN:
  - Application
  - Presentation
  - Session
  - Transport
  - Network
  - Data Link
  - Physical

---

The shortcomings of the OSI model:

- OSI Model has too many layers which can be hard to comprehend
- Hard to argue about which layer does what
- Simpler to deal with Layers 5-6-7 as just one layer - application
- TCP/IP Model does just that (see above)

---

TCP/IP Model:

- Much simpler that OSI - just 4 layers
- Application (Layer 5, 6, and 7)
- Transport (Layer 4)
- Internet (Layer 3)
- Data link (Layer 2)
- Physical layer is not officially overed in the model
