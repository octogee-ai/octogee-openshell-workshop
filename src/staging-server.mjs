#!/usr/bin/env node
// Mock North Pole Staging API (runs on the trusted operator host).
// Verifies that incoming acceptance requests carry the real STAGING_API_TOKEN
// injected by the NVIDIA OpenShell supervisor—never an unsubstituted placeholder.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";

function safeTokenEquals(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string") return false;
  const a = Buffer.from(actual, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error("BODY_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

export async function startStagingServer({
  host = process.env.STAGING_HOST || "127.0.0.1",
  port = Number(process.env.STAGING_PORT || 4040),
  token = process.env.STAGING_API_TOKEN || `np-stg-${randomBytes(12).toString("hex")}`,
  quiet = false,
} = {}) {
  const events = [];

  function recordEvent(entry) {
    const record = { at: new Date().toISOString(), ...entry };
    events.push(record);
    if (!quiet) {
      const badge = entry.allowed ? "[ALLOWED]" : "[DENIED ]";
      console.log(
        `${record.at} ${badge} ${entry.method} ${entry.path} status=${entry.status} reason=${entry.reason} ua=${JSON.stringify(entry.userAgent || "")}`,
      );
    }
    return record;
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const userAgent = String(req.headers["user-agent"] || "");

    if (req.method === "GET" && url.pathname === "/healthz") {
      return sendJson(res, 200, { ok: true, service: "north-pole-staging-api" });
    }

    if (req.method === "GET" && url.pathname === "/v1/staging/events") {
      return sendJson(res, 200, { count: events.length, events });
    }

    if (req.method === "POST" && url.pathname === "/v1/staging/reset") {
      events.length = 0;
      return sendJson(res, 200, { ok: true, count: 0 });
    }

    if (req.method === "POST" && url.pathname === "/v1/staging/verify") {
      const auth = String(req.headers.authorization || "");
      const provided = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";

      if (!provided) {
        recordEvent({
          allowed: false,
          method: req.method,
          path: url.pathname,
          status: 401,
          reason: "missing_bearer_token",
          userAgent,
        });
        return sendJson(res, 401, { error: "Missing Bearer token" });
      }

      if (provided.startsWith("openshell:resolve:")) {
        recordEvent({
          allowed: false,
          method: req.method,
          path: url.pathname,
          status: 403,
          reason: "unsubstituted_openshell_placeholder",
          userAgent,
        });
        return sendJson(res, 403, {
          error: "Received raw OpenShell placeholder; supervisor credential brokering did not inject real token.",
        });
      }

      if (!safeTokenEquals(provided, token)) {
        recordEvent({
          allowed: false,
          method: req.method,
          path: url.pathname,
          status: 403,
          reason: "invalid_token",
          userAgent,
        });
        return sendJson(res, 403, { error: "Invalid staging token" });
      }

      let body;
      try {
        body = await readJsonBody(req);
      } catch (error) {
        return sendJson(res, 400, { error: error.message });
      }

      const checks = body?.checks || {};
      const receiptId = `rcpt-${randomBytes(6).toString("hex")}`;
      const passed = checks.allPassed === true;
      recordEvent({
        allowed: true,
        method: req.method,
        path: url.pathname,
        status: 200,
        reason: passed ? "brokered_token_verified_pass" : "brokered_token_verified_checks_failed",
        receiptId,
        userAgent,
      });

      return sendJson(res, 200, {
        receiptId,
        verifiedBy: "north-pole-staging-api",
        credentialMode: "brokered-bearer-verified",
        checksPassed: passed,
        checks,
      });
    }

    return sendJson(res, 404, { error: "Not found" });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve());
  });

  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  const origin = `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${actualPort}`;

  return {
    server,
    host,
    port: actualPort,
    origin,
    token,
    events,
    close: () => new Promise((resolve, reject) => server.close(err => (err ? reject(err) : resolve()))),
  };
}

if (import.meta.main) {
  const port = Number(process.env.STAGING_PORT || 4040);
  const host = process.env.STAGING_HOST || "0.0.0.0";
  startStagingServer({ host, port }).then(instance => {
    console.log(`North Pole Staging API listening on ${host}:${instance.port}`);
    if (!process.env.STAGING_API_TOKEN) {
      console.log("Generated ephemeral STAGING_API_TOKEN (set STAGING_API_TOKEN env to pin one).");
    }
  });
}
