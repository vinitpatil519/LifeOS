'use strict'

// Reads can still succeed at quota. Keep each failed write in memory without
// concealing other records or telling the user the changes survived a reload.
function browserStore(getStorage, warn) {
  const pending = new Map()
  function write(key, value) {
    try {
      const disk = getStorage()
      if (value === null) disk.removeItem(key)
      else disk.setItem(key, value)
      pending.delete(key)
      return true
    } catch {
      pending.set(key, value)
      warn()
      return false
    }
  }
  return {
    getItem(key) {
      if (pending.has(key)) return pending.get(key)
      try {
        return getStorage().getItem(key)
      } catch {
        warn()
        return null
      }
    },
    setItem: (key, value) => write(key, String(value)),
    removeItem: (key) => write(key, null),
    readJSON(key, fallback, check = () => true) {
      try {
        const value = JSON.parse(this.getItem(key))
        if (value !== null && check(value)) return value
      } catch {}
      return fallback
    },
  }
}
if (typeof module !== 'undefined') module.exports = browserStore
