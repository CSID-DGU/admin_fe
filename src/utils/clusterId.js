const SUPPORTED_CLUSTER_IDS = new Set(["FARM", "LAB"]);

// 클러스터를 추측하거나 FARM으로 보정하지 않는다. Pod 조회는 운영 클러스터를 직접 읽으므로
// 호출자가 FARM/LAB 중 하나를 명시하지 않으면 네트워크 요청 전에 실패해야 한다.
export function canonicalClusterId(value) {
  const clusterId = String(value ?? "").trim().toUpperCase();
  if (!SUPPORTED_CLUSTER_IDS.has(clusterId)) {
    throw new TypeError(`Unsupported cluster id: ${clusterId || "(empty)"}`);
  }
  return clusterId;
}

// 대기 중인 신청은 아직 serverName이 없을 수 있다. 그 상태는 null로 보존하되, 값이 생긴 뒤에는
// 알 수 없는 이름을 조용히 FARM으로 바꾸지 않는다.
export function optionalClusterId(value) {
  if (value == null || String(value).trim() === "") return null;
  return canonicalClusterId(value);
}
