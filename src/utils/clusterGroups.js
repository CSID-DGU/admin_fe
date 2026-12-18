import { optionalClusterId, canonicalClusterId } from "./clusterId.js";

export function groupsForCluster(groups, clusterId) {
  const cluster = canonicalClusterId(clusterId);
  return groups.filter((group) => optionalClusterId(group.serverName) === cluster);
}
