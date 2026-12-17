#!/usr/bin/env node
// Demo sign-in for the OpenClaw multiplayer dashboard: one loopback port per synthetic
// teammate, standing in for an identity-aware proxy such as Cloudflare Access.
// Nothing here authenticates anyone. Reach it over SSH port forwarding, never a tunnel.

import { execFile } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";
import { connect as netConnect, isIP } from "node:net";
import { promisify } from "node:util";

const exec = promisify(execFile);

export const DEFAULT_ROLE = "teammate";
export const APPROVER_ROLE = "approver";

export const TEAM = Object.freeze([
  { id: "holly", name: "Holly", title: "Product", email: "holly@northpole.test", role: DEFAULT_ROLE, port: 4081, client: "192.0.2.11" },
  { id: "pip", name: "Pip", title: "Design", email: "pip@northpole.test", role: DEFAULT_ROLE, port: 4082, client: "192.0.2.12" },
  { id: "bram", name: "Bram", title: "Engineering", email: "bram@northpole.test", role: DEFAULT_ROLE, port: 4083, client: "192.0.2.13" },
  { id: "santa", name: "Santa", title: "Release approver", email: "santa@northpole.test", role: APPROVER_ROLE, port: 4084, client: "192.0.2.14" },
]);

export const IDENTITY_HEADER = "x-workshop-user";
const LOOPBACK = "127.0.0.1";
const HOP_BY_HOP = new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "te", "trailer", "upgrade"]);

export function teamOrigins(team = TEAM) {
  return team.map(member => `http://${LOOPBACK}:${member.port}`);
}

// Drops anything the browser could use to claim an identity or a client address,
// then states both from the listener the request arrived on.
export function forwardedHeaders(incoming, member) {
  const headers = {};
  for (const [name, value] of Object.entries(incoming)) {
    const lower = name.toLowerCase();
    if (lower === IDENTITY_HEADER || lower === "forwarded" || lower === "x-real-ip") continue;
    if (lower.startsWith("x-forwarded-") || lower.startsWith("x-openclaw-")) continue;
    headers[lower] = value;
  }
  headers[IDENTITY_HEADER] = member.email;
  headers["x-forwarded-for"] = member.client;
  headers["x-forwarded-proto"] = "http";
  headers["x-forwarded-host"] = `${LOOPBACK}:${member.port}`;
  return headers;
}

function parseUpstream(upstream) {
  const url = new URL(upstream);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (url.protocol !== "http:" || !(host === "localhost" || (isIP(host) && (host === "::1" || host.startsWith("127."))))) {
    throw new Error(`Team sign-in only forwards to a loopback http Gateway, got "${upstream}".`);
  }
  return { host, port: Number(url.port || 80) };
}

function startMemberListener(member, upstream) {
  const server = createServer((req, res) => {
    const headers = forwardedHeaders(req.headers, member);
    for (const name of HOP_BY_HOP) delete headers[name];
    const proxied = httpRequest(
      { host: upstream.host, port: upstream.port, method: req.method, path: req.url, headers },
      upstreamRes => {
        res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );
    proxied.on("error", error => {
      if (!res.headersSent) res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`OpenClaw Gateway is not reachable on ${upstream.host}:${upstream.port} (${error.message}).\n`);
    });
    req.pipe(proxied);
  });

  server.on("upgrade", (req, socket, head) => {
    const headers = forwardedHeaders(req.headers, member);
    const gateway = netConnect(upstream.port, upstream.host, () => {
      const lines = [`${req.method} ${req.url} HTTP/1.1`];
      for (const [name, value] of Object.entries(headers)) {
        for (const item of Array.isArray(value) ? value : [value]) lines.push(`${name}: ${item}`);
      }
      gateway.write(lines.join("\r\n") + "\r\n\r\n");
      if (head?.length) gateway.write(head);
      socket.pipe(gateway);
      gateway.pipe(socket);
    });
    const close = () => {
      socket.destroy();
      gateway.destroy();
    };
    gateway.on("error", close);
    socket.on("error", close);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(member.port, LOOPBACK, () => resolve(server));
  });
}

export async function startTeamProxy({ upstream = "http://127.0.0.1:18789", team = TEAM } = {}) {
  const target = parseUpstream(upstream);
  const servers = [];
  try {
    for (const member of team) servers.push(await startMemberListener(member, target));
  } catch (error) {
    for (const server of servers) server.close();
    throw error;
  }
  return {
    members: team.map((member, index) => ({
      ...member,
      port: servers[index].address().port,
      url: `http://${LOOPBACK}:${servers[index].address().port}/`,
    })),
    close: () =>
      Promise.all(
        servers.map(
          server =>
            new Promise(resolve => {
              server.closeAllConnections?.();
              server.close(() => resolve());
            }),
        ),
      ),
  };
}

async function callGateway(openclawCommand, method, params) {
  const args = ["gateway", "call", method, "--json"];
  if (params) args.push("--params", JSON.stringify(params));
  try {
    const { stdout } = await exec(openclawCommand, args, { encoding: "utf8", timeout: 60_000 });
    return JSON.parse(stdout);
  } catch (error) {
    // execFile's default message includes all command arguments.
    throw new Error(`${method} failed (${error.signal || error.code || "invalid gateway response"}).`);
  }
}

// A profile exists only after its first request through the sign-in port, and a role
// can only be assigned to an existing profile, so each teammate is signed in once first.
export async function assignTeamRoles({
  members,
  openclawCommand = "openclaw",
  callFn = (method, params) => callGateway(openclawCommand, method, params),
  fetchFn = fetch,
}) {
  for (const member of members) {
    const response = await fetchFn(member.url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
      throw new Error(`Sign-in for ${member.name} failed (HTTP ${response.status}). Is the OpenClaw Gateway running?`);
    }
  }
  const { profiles = [] } = await callFn("users.list");
  const assigned = [];
  for (const member of members) {
    const profile = profiles.find(candidate => (candidate.emails || []).includes(member.email));
    if (!profile) throw new Error(`OpenClaw has no profile for ${member.email} after sign-in.`);
    if (member.role !== DEFAULT_ROLE && profile.effectiveRole !== member.role) {
      await callFn("users.setRole", { profileId: profile.id, role: member.role });
    }
    // Each teammate manages their own name and portrait in the dashboard.
    assigned.push({ name: member.name, email: member.email, role: member.role, profileId: profile.id });
  }
  return assigned;
}
