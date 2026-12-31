import {randomInt} from 'node:crypto'

// The badge travels with the display name, including in scoreboards that only
// receive text. Identity, difficulty and eligibility stay on the original seat.
const names = [
  'LagWars', 'AimLos', 'Fehlkauf', 'MausLeer', 'KeinSkill', 'Ping999',
  'FastProfi', 'RespawnKarl', 'Ladebalken', 'Dauerletzter', 'AFKlaus', 'CamperUwe',
  'KartoffelPC', 'SkillIssue', 'OmaAmPad', 'Grafikfehler', 'Daneben', 'NullTreffer',
  'Lagbert', 'AltFHeinz', 'TastenSalat', 'MausTot', 'MausDefekt', 'WoBinIch',
  'BrotAmPad', 'PlanLos', 'RageQuit', 'PingPong', 'ZuSpaet', 'LeerTaste',
  'DoppelKlick', 'LaufFehler', 'FalscheMap', 'WLANWilli', 'AbflugAlex', 'AkkuLeer',
  'NullFPS', 'Fehlklick', 'WandTester', 'PechPilot', 'LadeNoch', 'NochEinTry',
  'ZielVorbei', 'PanikPaul', 'LagSabine', 'KlickMich', 'BodenProbe', 'LuftLoch',
  'PauseBitte', 'BremseWo', 'Letzter', 'StartFehler', 'PatchMich', 'KurzAFK',
  'OhneBrille', 'KnopfSuche', 'WegVomZiel', 'CrashKurs', 'Noobert', 'Sackgasse',
  'RuckelRudi', 'FastErster', 'KnappVorbei', 'BildSteht', 'Hoppla', 'UpsFalsch',
  'SchonTot', 'TastenDefekt', 'Tastentod', 'PadKaputt', 'WoIstW', 'KlickInsAus'
]

export function shuffledBotNames() {
  const deck = names.map(name => 'BOT ' + name)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

const key = name => String(name).trim().replace(/^bot\s+/i, '').toLowerCase()

// One draw per room, independent of the simulation's seeded random stream.
// Pass active seats for games whose bot serials increase without bound.
export function createBotNames(people, active) {
  const deck = shuffledBotNames()
  const assigned = new Map()
  return id => {
    const current = assigned.get(id)
    if (current) {
      const nickname = key(current)
      let conflict = false
      for (const p of people()) if (key(p.name) === nickname) { conflict = true; break }
      if (!conflict) return current
    }
    const taken = new Set(Array.from(people(), p => key(p.name)))
    if (active) {
      const live = new Set(active().map(p => p.id))
      for (const old of assigned.keys()) if (!live.has(old)) assigned.delete(old)
    }
    // Three-cell HUDs show B and the first two letters of the nickname.
    const initials = new Set()
    for (const name of assigned.values()) {
      taken.add(key(name))
      initials.add(key(name).slice(0, 2))
    }
    const index = deck.findIndex(name => !taken.has(key(name)) && !initials.has(key(name).slice(0, 2)))
    if (index < 0) throw new RangeError('Bot name pool exhausted')
    const [name] = deck.splice(index, 1)
    deck.push(name)
    assigned.set(id, name)
    return name
  }
}
