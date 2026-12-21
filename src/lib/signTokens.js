import { readCsv, writeCsv, getNextId } from './csv'
import crypto from 'crypto'

export function createSignToken(tourId, paymentRequestId = '') {
  const tokens = readCsv('sign_tokens.csv')
  const token = crypto.randomBytes(24).toString('hex')
  const newToken = {
    id: getNextId(tokens),
    token,
    tour_id: String(tourId),
    payment_request_id: paymentRequestId ? String(paymentRequestId) : '',
    created_at: new Date().toISOString(),
    signed_at: '',
    status: 'pending',
    reminder_sent: '',
  }
  tokens.push(newToken)
  writeCsv('sign_tokens.csv', tokens)
  return token
}

// One token covering several tours at once (e.g. one consolidated order for
// a client with many separately-booked dates) — tour_ids carries the full
// list as JSON, tour_id keeps the first one for any code that only reads
// that field. Every existing single-tour token still has no tour_ids at
// all, so readers must treat its absence as "not a group token".
export function createGroupSignToken(tourIds) {
  const tokens = readCsv('sign_tokens.csv')
  const token = crypto.randomBytes(24).toString('hex')
  const newToken = {
    id: getNextId(tokens),
    token,
    tour_id: String(tourIds[0]),
    tour_ids: JSON.stringify(tourIds.map(String)),
    payment_request_id: '',
    created_at: new Date().toISOString(),
    signed_at: '',
    status: 'pending',
    reminder_sent: '',
  }
  tokens.push(newToken)
  writeCsv('sign_tokens.csv', tokens)
  return token
}

export function getSignToken(token) {
  const tokens = readCsv('sign_tokens.csv')
  return tokens.find(t => t.token === token) || null
}

export function markTokenSigned(token) {
  const tokens = readCsv('sign_tokens.csv')
  const idx = tokens.findIndex(t => t.token === token)
  if (idx !== -1) {
    tokens[idx].signed_at = new Date().toISOString()
    tokens[idx].status = 'signed'
    writeCsv('sign_tokens.csv', tokens)
  }
}

export function getStaleUnsignedTokens(daysThreshold) {
  const tokens = readCsv('sign_tokens.csv')
  const cutoff = Date.now() - daysThreshold * 24 * 60 * 60 * 1000
  return tokens.filter(
    (t) =>
      t.status === 'pending' &&
      !t.reminder_sent &&
      new Date(t.created_at).getTime() <= cutoff,
  )
}

export function markReminderSent(token) {
  const tokens = readCsv('sign_tokens.csv')
  const idx = tokens.findIndex((t) => t.token === token)
  if (idx !== -1) {
    tokens[idx].reminder_sent = new Date().toISOString()
    writeCsv('sign_tokens.csv', tokens)
  }
}
