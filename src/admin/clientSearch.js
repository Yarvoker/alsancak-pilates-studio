function foldTurkish(value) {
  return String(value ?? '').toLocaleLowerCase('tr-TR')
}

function compactText(value) {
  return foldTurkish(value).replace(/\s+/g, '')
}

function nameWords(value) {
  return foldTurkish(value).trim().split(/\s+/).filter(Boolean)
}

function nameParts(fullName) {
  const words = nameWords(fullName)
  if (words.length === 0) return { first: '', last: '', given: '', surname: '' }
  if (words.length === 1) return { first: words[0], last: '', given: words[0], surname: '' }
  return {
    first: words.slice(0, -1).join(' '),
    last: words[words.length - 1],
    given: words[0],
    surname: words[words.length - 1],
  }
}

function digitsOnly(value) {
  return String(value ?? '').replace(/\D/g, '')
}

function nationalPhoneDigits(value) {
  let digits = digitsOnly(value)
  if (digits.startsWith('90') && digits.length > 10) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return digits
}

function phoneSearchNeedle(query) {
  let digits = digitsOnly(query)
  if (digits.startsWith('90')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = digits.slice(1)
  return digits
}

export function clientMatchesQuery(client, query) {
  const raw = String(query ?? '').trim()
  if (!raw) return true

  const needle = compactText(raw)
  const { first, last, given, surname } = nameParts(client?.full_name)
  const full = compactText(client?.full_name)
  const reversed = compactText(`${last} ${first}`)
  const ends = compactText(`${given} ${surname}`)
  const endsReversed = compactText(`${surname} ${given}`)
  const words = nameWords(client?.full_name)
  const tokens = nameWords(raw)
  const compactHit = Boolean(needle) && (
    full.includes(needle)
    || reversed.includes(needle)
    || compactText(first).includes(needle)
    || compactText(last).includes(needle)
    || (given && surname && (ends.includes(needle) || endsReversed.includes(needle)))
  )
  const tokenHit = tokens.length > 0 && tokens.every((token) => words.some((word) => word.includes(token)))
  const nameHit = compactHit || tokenHit

  const phoneNeedle = phoneSearchNeedle(raw)
  const phoneHit = Boolean(phoneNeedle) && nationalPhoneDigits(client?.phone).includes(phoneNeedle)

  return nameHit || phoneHit
}
