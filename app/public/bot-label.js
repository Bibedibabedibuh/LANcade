// Only for tiny HUD labels. The caller supplies the game's actual bot flag.
export function shortLabel(name, bot, limit) {
  if (bot && name.length > limit && name.startsWith('BOT ')) {
    return ((limit <= 3 ? 'B' : 'B:') + name.slice(4)).slice(0, limit)
  }
  return Array.from(name).slice(0, limit).join('')
}
