import {validBotLevel} from './public/bot-levels.js'

// Some games rebuild their seats on every broadcast. Track the active IDs in
// creation order, not the current screen position, team or display name.
export function createBotSkills() {
  const levels = new Map()
  return {
    sync(ids) {
      const active = new Set(ids)
      for (const id of levels.keys()) if (!active.has(id)) levels.delete(id)
      const inherited = [...levels.values()].at(-1) ?? 1
      for (const id of ids) if (!levels.has(id)) levels.set(id, inherited)
    },
    get: id => levels.get(id),
    set(id, level) {
      if (!levels.has(id) || !validBotLevel(level)) return false
      levels.set(id, level)
      return true
    }
  }
}
