import assert from "node:assert/strict";
import test from "node:test";

import { endpointOf } from "./publicEndpoint.js";

test("FARM public range maps only 30000-30079 to 9300-9379", () => {
  const endpoint = endpointOf("farm");
  assert.equal(endpoint.host, "210.94.179.19");
  assert.equal(endpoint.toPublicPort(30000), 9300);
  assert.equal(endpoint.toPublicPort(30079), 9379);
  assert.equal(endpoint.toPublicPort(30080), null);
});

test("LAB public range maps 30130-32767 to 9400-12037", () => {
  const endpoint = endpointOf("LAB");
  assert.equal(endpoint.host, "210.94.179.18");
  assert.equal(endpoint.toPublicPort(30130), 9400);
  assert.equal(endpoint.toPublicPort(32767), 12037);
  assert.equal(endpoint.toPublicPort(30129), null);
});

test("unknown server never falls back to FARM", () => {
  const endpoint = endpointOf("unknown");
  assert.equal(endpoint.host, null);
  assert.equal(endpoint.toPublicPort(30000), null);
});
