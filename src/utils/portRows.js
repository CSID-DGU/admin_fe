// 추가 포트 입력 줄 — 입력칸에 적은 것이 곧 신청 내용이다. 사용 신청과 변경 요청이 같이 쓴다.
// 줄 모양: { id, port, purpose }. port는 입력칸의 글자 그대로다(다 적기 전에는 숫자가 아닐 수 있다).

export const MAX_EXTRA_PORTS = 10; // 서버의 한도(SaveRequestRequestDTO.portRequests, PortChangeValue.MAX_PORTS)

let nextId = 1;

export function emptyPortRow() {
  return { id: nextId++, port: "", purpose: "" };
}

function isBlank(row) {
  return String(row.port).trim() === "" && row.purpose.trim() === "";
}

/** 이미 열린 포트를 줄로 채우고, 새 포트를 바로 적을 수 있게 빈 줄을 하나 붙인다. */
export function toPortRows(ports = []) {
  const rows = ports.map((port) => ({ id: nextId++, port: String(port.internalPort), purpose: port.usagePurpose }));
  return rows.length < MAX_EXTRA_PORTS ? [...rows, emptyPortRow()] : rows;
}

/** 줄을 지운다. 마지막 줄을 지우면 빈 줄을 남겨 적을 자리가 없어지지 않게 한다. */
export function removePortRow(rows, id) {
  const rest = rows.filter((row) => row.id !== id);
  return rest.length > 0 ? rest : [emptyPortRow()];
}

/**
 * 줄을 읽어 서버로 보낼 목록과 줄마다의 오류 문구를 준다. 빈 줄은 건너뛴다.
 * @param {Array<{ id: number, port: string, purpose: string }>} rows
 * @param {{ t: Function, protectedPorts: number[], protectedMessage: string, purposeError?: (purpose: string) => string | null, existing?: Array<{ internalPort: number, usagePurpose: string }> }} rules
 *   existing은 이미 열려 있는 포트다. 그대로 둔 줄은 용도 이름을 다시 검사하지 않는다 — 예전에 받은 이름 때문에 다른 포트를 못 바꾸면 안 된다.
 * @returns {{ ports: Array<{ internalPort: number, usagePurpose: string }>, errors: Record<number, string>, firstError: string | null }}
 */
export function readPortRows(rows, { t, protectedPorts, protectedMessage, purposeError, existing = [] }) {
  const ports = [];
  const errors = {};
  const seen = new Set();

  for (const row of rows) {
    if (isBlank(row)) continue;
    const internalPort = String(row.port).trim() === "" ? NaN : Number(row.port);
    const usagePurpose = row.purpose.trim() || t("data.portDefault", { port: internalPort });
    const kept = existing.some((port) => port.internalPort === internalPort && port.usagePurpose === usagePurpose);

    let error = null;
    if (!Number.isInteger(internalPort) || internalPort < 1 || internalPort > 65535) error = t("wizard.errPortRange");
    else if (protectedPorts.includes(internalPort)) error = protectedMessage;
    else if (seen.has(internalPort)) error = t("wizard.errPortDuplicate");
    else if (!kept) error = purposeError?.(usagePurpose) ?? null;

    if (error) {
      errors[row.id] = error;
      continue;
    }
    seen.add(internalPort);
    ports.push({ internalPort, usagePurpose });
  }
  return { ports, errors, firstError: Object.values(errors)[0] ?? null };
}
