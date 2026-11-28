import { canonicalClusterId } from "../utils/clusterId.js";

export function adminPodPath(clusterId, suffix = "") {
  const canonical = canonicalClusterId(clusterId);
  const normalizedSuffix = String(suffix ?? "").replace(/^\/+/, "");
  return `/api/admin/clusters/${canonical}/pods${normalizedSuffix ? `/${normalizedSuffix}` : ""}`;
}
