// The index is the wire value. Game-specific AI tuning stays with each game.
export const botLevels = Object.freeze(['Leicht', 'Mittel', 'Schwer'])
const english = Object.freeze(['Easy', 'Medium', 'Hard'])

export const botLevelNames = lang => lang === 'en' ? english : botLevels
export const validBotLevel = value => Number.isInteger(value) && value >= 0 && value < botLevels.length
