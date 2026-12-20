import test from "node:test";
import assert from "node:assert/strict";
import { MAX_EXTRA_PORTS, emptyPortRow, readPortRows, removePortRow, toPortRows } from "./portRows.js";
import { readPortChange } from "../pages/decs-console/user/changeRequest/changeRequestRules.js";

const t = (key, options) => (options?.port !== undefined ? `${key}:${options.port}` : key);
const rules = { t, protectedPorts: [22, 8888], protectedMessage: "protected" };
const row = (port, purpose = "") => ({ ...emptyPortRow(), port, purpose });

test("추가 버튼을 누르지 않아도 적은 포트가 그대로 들어간다", () => {
  const rows = toPortRows();
  assert.equal(rows.length, 1);
  rows[0] = { ...rows[0], port: "6006", purpose: " TensorBoard " };
  assert.deepEqual(readPortRows(rows, rules).ports, [{ internalPort: 6006, usagePurpose: "TensorBoard" }]);
});

test("빈 줄은 건너뛰고, 용도를 비우면 기본 이름을 쓴다", () => {
  const { ports, firstError } = readPortRows([row("", "  "), row("8000")], rules);
  assert.equal(firstError, null);
  assert.deepEqual(ports, [{ internalPort: 8000, usagePurpose: "data.portDefault:8000" }]);
});

test("잘못된 줄은 그 줄에만 오류를 단다", () => {
  const rows = [row("", "용도만"), row("70000"), row("1.5"), row("22"), row("6006"), row("6006")];
  const { ports, errors } = readPortRows(rows, rules);
  assert.deepEqual(rows.map((r) => errors[r.id] ?? null),
    ["wizard.errPortRange", "wizard.errPortRange", "wizard.errPortRange", "protected", null, "wizard.errPortDuplicate"]);
  assert.deepEqual(ports.map((p) => p.internalPort), [6006]);
});

test("이미 열린 포트를 줄로 채우고 빈 줄을 하나 붙이되 한도를 넘지 않는다", () => {
  const open = (count) => Array.from({ length: count }, (_, i) => ({ internalPort: 7000 + i, usagePurpose: "x" }));
  assert.deepEqual(toPortRows(open(1)).map((r) => r.port), ["7000", ""]);
  assert.equal(toPortRows(open(MAX_EXTRA_PORTS)).length, MAX_EXTRA_PORTS);
});

test("마지막 줄을 지우면 빈 줄이 남는다", () => {
  const rows = [row("6006")];
  assert.deepEqual(removePortRow(rows, rows[0].id).map((r) => r.port), [""]);
});

test("변경 요청은 6080과 vnc 용도를 막지만, 이미 열린 포트의 이름은 다시 검사하지 않는다", () => {
  const server = { extraPorts: [{ internalPort: 5901, purpose: "my-vnc" }, { internalPort: 6080, purpose: "novnc" }] };
  const kept = row("5901", "my-vnc");
  const rows = [kept, row("6080"), row("6081", "noVNC"), row("6082", "원격 화면")];
  const { ports, errors } = readPortChange(rows, server, t);
  assert.deepEqual(rows.map((r) => errors[r.id] ?? null), [null, "change.errPortProtected", "change.errPortPurposeReserved", null]);
  assert.deepEqual(ports.map((p) => p.internalPort), [5901, 6082]);
});
