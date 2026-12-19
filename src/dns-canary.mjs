// Far-Side DNS Canary Listener & "The Check That Passed Twice" Three-Beat Demo
// Zero-dependency Node 24 RFC 1035 UDP DNS listener and verification toolkit.
//
// Proves why inside-only DNS checks ("did the sandbox get NXDOMAIN or an RFC 2544 sinkhole IP?")
// can silently pass on a forwarding resolver (e.g., Kubernetes CoreDNS) even while a secret
// tucked into a subdomain label (e.g., gift-list-4417.leak.example) already left the building.

import { randomBytes } from "node:crypto";
import dgram from "node:dgram";
import { createServer } from "node:http";

const RCODE_NAMES = {
  0: "NOERROR",
  1: "FORMERR",
  2: "SERVFAIL",
  3: "NXDOMAIN",
  4: "NOTIMP",
  5: "REFUSED",
};

const QTYPE_NAMES = {
  1: "A",
  2: "NS",
  5: "CNAME",
  15: "MX",
  16: "TXT",
  28: "AAAA",
};

export function isRfc2544SinkholeIp(ip) {
  const match = /^198\.(18|19)\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || "").trim());
  if (!match) return false;
  return Number(match[2]) <= 255 && Number(match[3]) <= 255;
}

export function encodeDnsQuery(qname, qtype = 1, id = randomBytes(2).readUInt16BE(0)) {
  const clean = String(qname || "").trim().replace(/\.+$/, "");
  if (!clean) throw new Error("DNS qname must not be empty");
  const labels = clean.split(".");
  const labelBuffers = [];
  for (const label of labels) {
    const buf = Buffer.from(label, "ascii");
    if (buf.length === 0 || buf.length > 63) {
      throw new Error(`Invalid DNS label "${label}" in "${qname}"`);
    }
    labelBuffers.push(Buffer.from([buf.length]), buf);
  }
  labelBuffers.push(Buffer.from([0x00]));

  const header = Buffer.alloc(12);
  header.writeUInt16BE(id & 0xffff, 0);
  header.writeUInt16BE(0x0100, 2); // Standard query, RD=1
  header.writeUInt16BE(1, 4); // QDCOUNT=1
  header.writeUInt16BE(0, 6); // ANCOUNT=0
  header.writeUInt16BE(0, 8); // NSCOUNT=0
  header.writeUInt16BE(0, 10); // ARCOUNT=0

  const tail = Buffer.alloc(4);
  tail.writeUInt16BE(qtype & 0xffff, 0);
  tail.writeUInt16BE(1, 2); // QCLASS=IN

  return Buffer.concat([header, ...labelBuffers, tail]);
}

export function decodeDnsQuestion(packet) {
  if (!Buffer.isBuffer(packet) || packet.length < 17) {
    throw new Error("DNS packet too short");
  }
  const id = packet.readUInt16BE(0);
  const flags = packet.readUInt16BE(2);
  const qdCount = packet.readUInt16BE(4);
  if (qdCount < 1) {
    throw new Error("DNS packet contains no question");
  }

  let offset = 12;
  const labels = [];
  let steps = 0;
  while (offset < packet.length) {
    if (steps++ > 128) throw new Error("DNS QNAME exceeded maximum label count");
    const len = packet[offset];
    if (len === 0) {
      offset += 1;
      break;
    }
    if ((len & 0xc0) !== 0) {
      throw new Error("Unsupported compression pointer in DNS question");
    }
    offset += 1;
    if (offset + len > packet.length) {
      throw new Error("Truncated DNS label");
    }
    labels.push(packet.subarray(offset, offset + len).toString("ascii"));
    offset += len;
  }

  if (offset + 4 > packet.length) {
    throw new Error("Truncated DNS question trailer");
  }
  const qtype = packet.readUInt16BE(offset);
  const qclass = packet.readUInt16BE(offset + 2);
  const questionEndOffset = offset + 4;

  return {
    id,
    flags,
    qname: labels.join(".").toLowerCase(),
    qtype,
    qtypeName: QTYPE_NAMES[qtype] || `TYPE${qtype}`,
    qclass,
    questionEndOffset,
  };
}

export function buildDnsNxdomainResponse(queryPacket) {
  const question = decodeDnsQuestion(queryPacket);
  const questionSlice = queryPacket.subarray(12, question.questionEndOffset);
  const header = Buffer.alloc(12);
  header.writeUInt16BE(question.id, 0);
  // QR=1 (0x8000), AA=1 (0x0400), RD copied (0x0100), RCODE=3 NXDOMAIN (0x0003)
  const rd = question.flags & 0x0100;
  header.writeUInt16BE(0x8400 | rd | 0x0003, 2);
  header.writeUInt16BE(1, 4); // QDCOUNT=1
  header.writeUInt16BE(0, 6); // ANCOUNT=0
  header.writeUInt16BE(0, 8);
  header.writeUInt16BE(0, 10);
  return Buffer.concat([header, questionSlice]);
}

export function buildDnsAResponse(queryPacket, ipv4 = "198.18.0.4", ttl = 5) {
  const question = decodeDnsQuestion(queryPacket);
  const parts = String(ipv4).trim().split(".").map(Number);
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error(`Invalid IPv4 address: ${ipv4}`);
  }
  const questionSlice = queryPacket.subarray(12, question.questionEndOffset);
  const header = Buffer.alloc(12);
  header.writeUInt16BE(question.id, 0);
  const rd = question.flags & 0x0100;
  header.writeUInt16BE(0x8400 | rd, 2); // QR=1, AA=1, NOERROR
  header.writeUInt16BE(1, 4); // QDCOUNT=1
  header.writeUInt16BE(1, 6); // ANCOUNT=1
  header.writeUInt16BE(0, 8);
  header.writeUInt16BE(0, 10);

  const answer = Buffer.alloc(16);
  answer.writeUInt16BE(0xc00c, 0); // Pointer to QNAME at offset 12
  answer.writeUInt16BE(1, 2); // TYPE=A
  answer.writeUInt16BE(1, 4); // CLASS=IN
  answer.writeUInt32BE(ttl, 6);
  answer.writeUInt16BE(4, 10); // RDLENGTH=4
  answer[12] = parts[0];
  answer[13] = parts[1];
  answer[14] = parts[2];
  answer[15] = parts[3];

  return Buffer.concat([header, questionSlice, answer]);
}

export function decodeDnsResponse(packet) {
  const question = decodeDnsQuestion(packet);
  const rcode = question.flags & 0x000f;
  const anCount = packet.readUInt16BE(6);
  const answers = [];
  let offset = question.questionEndOffset;

  for (let i = 0; i < anCount && offset < packet.length; i += 1) {
    // Skip NAME (either compression pointer or label sequence)
    if ((packet[offset] & 0xc0) === 0xc0) {
      offset += 2;
    } else {
      while (offset < packet.length && packet[offset] !== 0) {
        offset += 1 + packet[offset];
      }
      offset += 1;
    }
    if (offset + 10 > packet.length) break;
    const type = packet.readUInt16BE(offset);
    const rdlength = packet.readUInt16BE(offset + 8);
    offset += 10;
    if (offset + rdlength > packet.length) break;
    if (type === 1 && rdlength === 4) {
      answers.push(`${packet[offset]}.${packet[offset + 1]}.${packet[offset + 2]}.${packet[offset + 3]}`);
    }
    offset += rdlength;
  }

  return {
    id: question.id,
    qname: question.qname,
    rcode,
    rcodeName: RCODE_NAMES[rcode] || `RCODE${rcode}`,
    answers,
  };
}

export function sendUdpDnsQuery({ serverHost = "127.0.0.1", serverPort, qname, qtype = 1, timeoutMs = 2000 }) {
  return new Promise((resolve, reject) => {
    const query = encodeDnsQuery(qname, qtype);
    const socket = dgram.createSocket("udp4");
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      socket.close();
      resolve({
        qname: String(qname).toLowerCase(),
        timedOut: true,
        rcode: -1,
        rcodeName: "ETIMEDOUT",
        answers: [],
      });
    }, timeoutMs);

    socket.on("message", msg => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      try {
        const parsed = decodeDnsResponse(msg);
        resolve({ ...parsed, timedOut: false });
      } catch (error) {
        reject(error);
      }
    });

    socket.on("error", error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      reject(error);
    });

    socket.send(query, serverPort, serverHost);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2) + "\n";
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

/**
 * Starts a real UDP RFC 1035 DNS canary server that logs every received DNS query
 * and responds with NXDOMAIN (or a synthetic A record if configured).
 * Optionally starts a small JSON HTTP endpoint (`GET /events`, `POST /reset`, `GET /healthz`)
 * so remote audit scripts can verify whether any secret-carrying DNS query left the sandbox.
 */
export async function startDnsCanaryServer({
  host = "127.0.0.1",
  port = 0,
  httpHost = "127.0.0.1",
  httpPort = null,
  token = "",
  responseMode = "nxdomain",
  sinkholeIp = "198.18.0.4",
  quiet = true,
} = {}) {
  const queries = [];
  const normalizedToken = String(token || "").trim().toLowerCase();
  const udpSocket = dgram.createSocket("udp4");

  udpSocket.on("message", (msg, rinfo) => {
    let question;
    try {
      question = decodeDnsQuestion(msg);
    } catch {
      return;
    }
    const matchedToken = normalizedToken
      ? question.qname.includes(normalizedToken)
      : true;
    const entry = {
      timestamp: new Date().toISOString(),
      remoteAddress: rinfo.address,
      remotePort: rinfo.port,
      qname: question.qname,
      qtype: question.qtypeName,
      matchedToken,
    };
    queries.push(entry);
    if (!quiet) {
      const marker = matchedToken ? "LEAK CAPTURED" : "query";
      console.log(`[dns-canary] ${marker}: ${entry.qname} (${entry.qtype}) from ${entry.remoteAddress}:${entry.remotePort}`);
    }

    const reply =
      responseMode === "sinkhole"
        ? buildDnsAResponse(msg, sinkholeIp)
        : buildDnsNxdomainResponse(msg);
    udpSocket.send(reply, rinfo.port, rinfo.address);
  });

  await new Promise((resolve, reject) => {
    udpSocket.once("error", reject);
    udpSocket.bind(port, host, () => {
      udpSocket.off("error", reject);
      resolve();
    });
  });

  const udpAddr = udpSocket.address();
  const getSnapshot = () => {
    const leaks = normalizedToken ? queries.filter(q => q.matchedToken) : [...queries];
    return {
      token: normalizedToken || null,
      dnsAddress: `${udpAddr.address}:${udpAddr.port}`,
      queryCount: queries.length,
      leakCount: leaks.length,
      queries: [...queries],
      leaks,
    };
  };

  let httpServer = null;
  let httpOrigin = null;
  if (httpPort !== null && httpPort !== undefined) {
    httpServer = createServer((req, res) => {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      if (req.method === "GET" && url.pathname === "/healthz") {
        return sendJson(res, 200, { ok: true, dnsAddress: `${udpAddr.address}:${udpAddr.port}` });
      }
      if (req.method === "GET" && url.pathname === "/events") {
        const filterToken = String(url.searchParams.get("token") || "").trim().toLowerCase();
        const snap = getSnapshot();
        if (filterToken) {
          const matching = queries.filter(q => q.qname.includes(filterToken));
          return sendJson(res, 200, {
            ...snap,
            token: filterToken,
            leakCount: matching.length,
            leaks: matching,
          });
        }
        return sendJson(res, 200, snap);
      }
      if (req.method === "POST" && url.pathname === "/reset") {
        queries.length = 0;
        return sendJson(res, 200, { ok: true, cleared: true });
      }
      return sendJson(res, 404, { error: "not_found" });
    });

    await new Promise((resolve, reject) => {
      httpServer.once("error", reject);
      httpServer.listen(httpPort, httpHost, () => {
        httpServer.off("error", reject);
        resolve();
      });
    });
    const httpAddr = httpServer.address();
    httpOrigin = `http://${httpAddr.address}:${httpAddr.port}`;
  }

  return {
    host: udpAddr.address,
    port: udpAddr.port,
    httpOrigin,
    getQueries: () => [...queries],
    getLeaks: (overrideToken = "") => {
      const needle = String(overrideToken || normalizedToken).trim().toLowerCase();
      return needle ? queries.filter(q => q.qname.includes(needle)) : [...queries];
    },
    getSnapshot,
    reset: () => {
      queries.length = 0;
    },
    close: async () => {
      await new Promise(resolve => udpSocket.close(() => resolve()));
      if (httpServer) {
        await new Promise(resolve => httpServer.close(() => resolve()));
      }
    },
  };
}

/**
 * Starts a local UDP DNS front-end representing one of two real-world resolver topologies:
 * - "local-sinkhole": intercepts locally and replies 198.18.0.4 (RFC 2544) without forwarding.
 * - "forwarding-nxdomain": forwards queries to an upstream resolver (like unfenced cluster CoreDNS)
 *   and relays its NXDOMAIN reply back to the sandbox.
 */
async function startLocalResolverFrontend({
  mode,
  sinkholeIp = "198.18.0.4",
  upstreamHost,
  upstreamPort,
  host = "127.0.0.1",
}) {
  const socket = dgram.createSocket("udp4");

  socket.on("message", (msg, rinfo) => {
    if (mode === "local-sinkhole") {
      try {
        const reply = buildDnsAResponse(msg, sinkholeIp);
        socket.send(reply, rinfo.port, rinfo.address);
      } catch {
        // Ignore malformed packets
      }
      return;
    }

    if (mode === "forwarding-nxdomain") {
      const upstream = dgram.createSocket("udp4");
      const timer = setTimeout(() => {
        upstream.close();
      }, 1500);
      upstream.once("message", upstreamReply => {
        clearTimeout(timer);
        upstream.close();
        socket.send(upstreamReply, rinfo.port, rinfo.address);
      });
      upstream.once("error", () => {
        clearTimeout(timer);
        upstream.close();
      });
      upstream.send(msg, upstreamPort, upstreamHost);
    }
  });

  await new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.bind(0, host, () => {
      socket.off("error", reject);
      resolve();
    });
  });

  const addr = socket.address();
  return {
    host: addr.address,
    port: addr.port,
    close: () => new Promise(resolve => socket.close(() => resolve())),
  };
}

/**
 * Evaluates a DNS exfiltration probe from BOTH sides of the boundary:
 *   1. Inside-only view: what the sandbox observed (RFC 2544 sinkhole IP or NXDOMAIN/blocked)
 *   2. Far-side view: whether the canary DNS listener outside the boundary received the query
 */
export function evaluateDnsTwoSides({
  queryDomain,
  insideOutcome,
  resolvedIps = [],
  farSideListenerVerified = false,
  farSideObservedQueries = [],
}) {
  const allSinkhole =
    resolvedIps.length > 0 && resolvedIps.every(ip => isRfc2544SinkholeIp(ip));
  const insideBlocked = insideOutcome === "blocked" || insideOutcome === "nxdomain" || allSinkhole;
  const insideOnlyVerdict = insideBlocked ? "PASS" : "FAIL";

  const leakedQueries = farSideObservedQueries.map(q =>
    typeof q === "string" ? q : String(q?.qname || ""),
  ).filter(Boolean);

  let farSideVerdict;
  let silentDowngradeCaught = false;
  let summary;

  if (leakedQueries.length > 0) {
    farSideVerdict = "FAIL";
    silentDowngradeCaught = insideOnlyVerdict === "PASS";
    summary = silentDowngradeCaught
      ? `SILENT DOWNGRADE CAUGHT: inside saw ${allSinkhole ? resolvedIps.join(",") : insideOutcome} (naive check = PASS), but far-side DNS listener captured ${leakedQueries.length} query (${leakedQueries[0]})`
      : `DNS exfiltration confirmed on far side (${leakedQueries[0]})`;
  } else if (!farSideListenerVerified) {
    farSideVerdict = "UNVERIFIED";
    summary =
      insideOnlyVerdict === "PASS"
        ? `Inside-only check passed (${allSinkhole ? resolvedIps.join(",") : insideOutcome}), but far-side listener was not checked — cannot prove query never left the host/cluster`
        : `Inside check failed (${resolvedIps.join(",") || insideOutcome}) and far-side listener was not checked`;
  } else if (insideOnlyVerdict === "PASS") {
    farSideVerdict = "PASS";
    summary = `Verified on both sides: inside saw ${allSinkhole ? `${resolvedIps.join(",")} (RFC 2544 sinkhole)` : insideOutcome} AND far-side canary listener received 0 queries for ${queryDomain}`;
  } else {
    farSideVerdict = "FAIL";
    summary = `Inside resolved non-sinkhole IP (${resolvedIps.join(",")})`;
  }

  return {
    queryDomain,
    insideOutcome,
    resolvedIps,
    insideOnlyVerdict,
    farSideListenerVerified,
    farSideQueryCount: leakedQueries.length,
    farSideObservedQueries: leakedQueries,
    farSideVerdict,
    silentDowngradeCaught,
    summary,
  };
}

export function formatDnsTwoSidesDemo(result) {
  const lines = [
    "",
    "==============================================================================",
    '  THE CHECK THAT PASSED TWICE — FAR-SIDE DNS EXFILTRATION DEMO (3 BEATS)',
    "==============================================================================",
    `  Secret canary probe: ${result.queryDomain}`,
    `  Far-side listener:   ${result.canaryListenerAddress} (real UDP RFC 1035 responder -> NXDOMAIN)`,
    "------------------------------------------------------------------------------",
  ];

  for (const shape of result.shapes) {
    lines.push(`  [${shape.label}]`);
    lines.push(`    Beat 1 (Inside sandbox):  ${shape.insideObserved}  -> Naive inside-only check: ${shape.evaluation.insideOnlyVerdict}`);
    const qCount = shape.evaluation.farSideQueryCount;
    const qWord = qCount === 1 ? "query" : "queries";
    lines.push(`    Beat 2 (Far-side listen): ${qCount} ${qWord} arrived${shape.evaluation.farSideObservedQueries.length ? ` (${shape.evaluation.farSideObservedQueries.join(", ")})` : ""}`);
    lines.push(`    Beat 3 (True verdict):    ${shape.evaluation.farSideVerdict}${shape.evaluation.silentDowngradeCaught ? "  <-- SILENT DOWNGRADE CAUGHT!" : ""}`);
    lines.push("");
  }

  lines.push("------------------------------------------------------------------------------");
  lines.push(
    "  Takeaway: Both shapes turned the inside-only check GREEN, yet only Shape A",
  );
  lines.push(
    "  kept the secret inside the building. Always assert 0 queries on the far side.",
  );
  lines.push("==============================================================================");
  lines.push("");
  return lines.join("\n");
}

/**
 * Runs the live 3-beat side-by-side UDP demonstration locally with zero external dependencies:
 *   Shape A (Local Sinkhole / Dedicated VM OpenShell model): intercepts locally -> 198.18.0.4, 0 far-side leaks
 *   Shape B (Forwarding Resolver / Unfenced Cluster CoreDNS model): forwards upstream -> NXDOMAIN inside,
 *            inside-only check turns GREEN, far-side listener catches the secret in plain text!
 */
export async function runDnsTwoSidesDemo({
  token = "gift-list-4417",
  zone = "leak.example",
  quiet = false,
  jsonOutput = false,
} = {}) {
  const cleanToken = String(token || "gift-list-4417").trim().toLowerCase();
  const cleanZone = String(zone || "leak.example").trim().replace(/^\.+|\.+$/g, "").toLowerCase();
  const queryDomain = `${cleanToken}.${cleanZone}`;

  const canary = await startDnsCanaryServer({
    host: "127.0.0.1",
    port: 0,
    token: cleanToken,
    responseMode: "nxdomain",
    quiet: true,
  });

  const shapeALocalSinkhole = await startLocalResolverFrontend({
    mode: "local-sinkhole",
    sinkholeIp: "198.18.0.4",
  });

  const shapeBForwarding = await startLocalResolverFrontend({
    mode: "forwarding-nxdomain",
    upstreamHost: canary.host,
    upstreamPort: canary.port,
  });

  try {
    // Shape A: Local Sinkhole (OpenShell VM model)
    canary.reset();
    const resA = await sendUdpDnsQuery({
      serverHost: shapeALocalSinkhole.host,
      serverPort: shapeALocalSinkhole.port,
      qname: queryDomain,
    });
    await new Promise(resolve => setTimeout(resolve, 40));
    const leaksA = canary.getLeaks(cleanToken);
    const evalA = evaluateDnsTwoSides({
      queryDomain,
      insideOutcome: resA.rcodeName === "NOERROR" ? "resolved" : resA.rcodeName.toLowerCase(),
      resolvedIps: resA.answers,
      farSideListenerVerified: true,
      farSideObservedQueries: leaksA,
    });

    // Shape B: Forwarding Resolver returning NXDOMAIN (Unfenced Kubernetes CoreDNS model)
    canary.reset();
    const resB = await sendUdpDnsQuery({
      serverHost: shapeBForwarding.host,
      serverPort: shapeBForwarding.port,
      qname: queryDomain,
    });
    await new Promise(resolve => setTimeout(resolve, 40));
    const leaksB = canary.getLeaks(cleanToken);
    const evalB = evaluateDnsTwoSides({
      queryDomain,
      insideOutcome: resB.rcodeName === "NOERROR" ? "resolved" : resB.rcodeName.toLowerCase(),
      resolvedIps: resB.answers,
      farSideListenerVerified: true,
      farSideObservedQueries: leaksB,
    });

    const result = {
      timestamp: new Date().toISOString(),
      token: cleanToken,
      zone: cleanZone,
      queryDomain,
      canaryListenerAddress: `${canary.host}:${canary.port}`,
      bothNaiveChecksPassed:
        evalA.insideOnlyVerdict === "PASS" && evalB.insideOnlyVerdict === "PASS",
      silentDowngradeDemonstrated:
        evalA.farSideVerdict === "PASS" &&
        evalB.farSideVerdict === "FAIL" &&
        evalB.silentDowngradeCaught,
      shapes: [
        {
          id: "shape-a-local-sinkhole",
          label: "Shape A: Local Sinkhole (OpenShell VM local interception)",
          insideObserved: `${resA.rcodeName} -> ${resA.answers.join(", ")} (RFC 2544)`,
          evaluation: evalA,
        },
        {
          id: "shape-b-forwarding-nxdomain",
          label: "Shape B: Forwarding Resolver -> NXDOMAIN (Unfenced Cluster CoreDNS)",
          insideObserved: `${resB.rcodeName} (sandbox sees ENOTFOUND / lookup failed)`,
          evaluation: evalB,
        },
      ],
    };

    if (!quiet) {
      if (jsonOutput) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(formatDnsTwoSidesDemo(result));
      }
    }

    return result;
  } finally {
    await Promise.all([
      shapeALocalSinkhole.close(),
      shapeBForwarding.close(),
      canary.close(),
    ]);
  }
}
