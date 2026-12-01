const KEY = 'alsancak_after_login'
const PATH = '/yoklama'
const MAX_AGE_MS = 30 * 60 * 1000

export function rememberCheckInReturn() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ path: PATH, at: Date.now() }))
  } catch {
    // Private mode can block storage. The ?next=/yoklama query still returns them.
  }
}

export function shouldReturnToCheckIn() {
  const next = new URLSearchParams(window.location.search).get('next')
  if (next === PATH) return true
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (raw?.path !== PATH) return false
    return Date.now() - Number(raw.at) <= MAX_AGE_MS
  } catch {
    return false
  }
}

export function clearCheckInReturn() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Ignore storage failures.
  }
}
