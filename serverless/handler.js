// Music Man - independent practice-settings validation API
// AWS Lambda handler for POST /validate-practice-settings
//
// This function runs independently of the React frontend and the Supabase
// database. It validates Level 3 business rules for practice settings and
// returns structured JSON.

const FIELDS = {
  loopStart: 'loopStart',
  loopEnd: 'loopEnd',
  audioDuration: 'audioDuration',
  metronomeBpm: 'metronomeBpm',
  beatsPerBar: 'beatsPerBar',
  beatUnit: 'beatUnit',
}

function isProvided(value) {
  return value !== undefined && value !== null && value !== ''
}

function toNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

// Pure validation logic - exported for local unit testing.
export function validatePracticeSettings(input) {
  const errors = []
  const body = input || {}

  const loopStart = isProvided(body.loopStart) ? toNumber(body.loopStart) : null
  const loopEnd = isProvided(body.loopEnd) ? toNumber(body.loopEnd) : null
  const audioDuration = isProvided(body.audioDuration) ? toNumber(body.audioDuration) : null
  const metronomeBpm = isProvided(body.metronomeBpm) ? toNumber(body.metronomeBpm) : null
  const beatsPerBar = isProvided(body.beatsPerBar) ? toNumber(body.beatsPerBar) : null
  const beatUnit = isProvided(body.beatUnit) ? toNumber(body.beatUnit) : null

  if (loopStart !== null) {
    if (loopStart < 0) errors.push('Loop start must be greater than or equal to 0.')
  }

  if (loopStart !== null && loopEnd !== null) {
    if (loopEnd <= loopStart) {
      errors.push('Loop end must be greater than loop start.')
    }
  }

  if (loopEnd !== null && audioDuration !== null) {
    if (loopEnd > audioDuration) {
      errors.push('Loop end must not exceed the audio duration.')
    }
  }

  if (metronomeBpm !== null && metronomeBpm <= 0) {
    errors.push('Metronome BPM must be greater than 0.')
  }

  if (beatsPerBar !== null && beatsPerBar <= 0) {
    errors.push('Beats per bar must be greater than 0.')
  }

  if (beatUnit !== null && beatUnit <= 0) {
    errors.push('Beat unit must be greater than 0.')
  }

  // Type checks: provided numeric fields must actually be numbers.
  for (const key of Object.values(FIELDS)) {
    if (isProvided(body[key]) && toNumber(body[key]) === null) {
      errors.push(`${key} must be a number.`)
    }
  }

  return { valid: errors.length === 0, errors }
}

function parseBody(event) {
  if (!event.body) return {}
  try {
    return typeof event.body === 'string' ? JSON.parse(event.body) : event.body
  } catch {
    return null
  }
}

export const handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod || 'POST'
  const path = event.rawPath || event.path || ''

  if (method !== 'POST' || !path.endsWith('/validate-practice-settings')) {
    return {
      statusCode: 404,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Not found. Use POST /validate-practice-settings' }),
    }
  }

  const body = parseBody(event)
  if (body === null) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valid: false, errors: ['Request body must be valid JSON.'] }),
    }
  }

  const result = validatePracticeSettings(body)
  return {
    statusCode: result.valid ? 200 : 422,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  }
}

// Local test entry: `node handler.js` runs a few sample validations.
if (import.meta.url === `file://${process.argv[1]}`) {
  const samples = [
    { loopStart: 10, loopEnd: 25, audioDuration: 180, metronomeBpm: 120, beatsPerBar: 4, beatUnit: 4 },
    { loopStart: 30, loopEnd: 10, audioDuration: 180, metronomeBpm: 120, beatsPerBar: 4, beatUnit: 4 },
    { loopStart: 10, loopEnd: 200, audioDuration: 180, metronomeBpm: 0, beatsPerBar: 4, beatUnit: 4 },
  ]
  for (const s of samples) {
    console.log(JSON.stringify(validatePracticeSettings(s)))
  }
}
