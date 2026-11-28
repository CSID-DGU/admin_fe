// 서버(FARM, LAB …)마다 공인 주소와 포트 포워딩 대역이 다르다. 새 서버는 여기에 한 줄만 더하면 된다.
// pfSense 오프셋 매핑: 공인 publicPortBase~ 가 같은 오프셋으로 NodePort nodePortBase~ 에 넘어간다.
const SERVER_ENDPOINTS = {
  // FARM: 210.94.179.19:9300-9379 → NodePort 30000-30079
  FARM: { host: "210.94.179.19", nodePortBase: 30000, publicPortBase: 9300, size: 80 },
  // LAB: 210.94.179.18:9400-12037 → NodePort 30130-32767
  LAB: { host: "210.94.179.18", nodePortBase: 30130, publicPortBase: 9400, size: 2638 },
};

const DEFAULT_SERVER = "FARM";

// 알 수 없는 서버를 FARM으로 추측하면 다른 클러스터의 주소를 안내하게 된다.
// 이 경우는 명시적으로 외부 접속 불가를 반환한다.
export function endpointOf(serverName) {
  const key = String(serverName ?? "").toUpperCase();
  const endpoint = SERVER_ENDPOINTS[key];
  if (!endpoint) {
    return { host: null, toPublicPort: () => null };
  }
  return {
    host: endpoint.host,
    // NodePort를 외부 공개 포트로 변환한다. 매핑 대역 밖이면 null(외부 접속 불가).
    toPublicPort(nodePort) {
      const offset = Number(nodePort) - endpoint.nodePortBase;
      return offset >= 0 && offset < endpoint.size ? endpoint.publicPortBase + offset : null;
    },
  };
}

// 클러스터 정보가 아직 없는 구 화면만 하위 호환으로 FARM을 명시해 사용한다.
const defaultEndpoint = endpointOf(DEFAULT_SERVER);
export const PUBLIC_HOST = defaultEndpoint.host;
export const toPublicPort = defaultEndpoint.toPublicPort;
