import type { GameQuota, User } from "./api/types"

// Preserve the builder interface while account quotas are suspended. No network requests.
const disabledQuota = {
  quota: null as GameQuota | null, status: "idle", message: "",
  applyQuota(_quota?: GameQuota | null) {},
  recordLocalChallengeCheck(_challenge: { serverQuota?: GameQuota | null }) { return null },
  async refreshQuota(_options: { signal?: AbortSignal } = {}) { return null },
}

export function useGameQuota(_currentUser?: User | null, _options: { onAuthExpired?: () => void } = {}) {
 return disabledQuota
}
