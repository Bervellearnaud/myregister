import { createHmac, timingSafeEqual } from 'node:crypto'

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}

const respond = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) })
const base64url = (value) => Buffer.from(value).toString('base64url')
const signature = (value, secret) => createHmac('sha256', secret).update(value).digest('base64url')

function issueToken(secret) {
  const payload = base64url(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }))
  const content = `v1.${payload}`
  return `${content}.${signature(content, secret)}`
}

function isAuthorized(event, secret) {
  const token = event.headers?.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== 'v1') return false
  const content = `${parts[0]}.${parts[1]}`
  const expected = Buffer.from(signature(content, secret))
  const actual = Buffer.from(parts[2])
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString()).exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left))
  const b = Buffer.from(String(right))
  return a.length === b.length && timingSafeEqual(a, b)
}

async function supabaseRequest(path, options = {}) {
  const baseUrl = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!baseUrl || !key) throw new Error('Configuration Supabase manquante')
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  const text = await response.text()
  if (!response.ok) {
    console.error('Supabase request failed:', response.status, text)
    throw new Error('La base de données a refusé la requête')
  }
  return text ? JSON.parse(text) : null
}

export async function handler(event) {
  const path = event.path.replace(/^\/.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/'
  const method = event.httpMethod

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: { ...headers, Allow: 'GET, POST, DELETE, OPTIONS' }, body: '' }
  }

  if (path === '/login' && method === 'POST') {
    const adminPassword = process.env.ADMIN_PASSWORD
    const sessionSecret = process.env.SESSION_SECRET
    if (!adminPassword || !sessionSecret) {
      return respond(500, { error: 'La configuration de sécurité du serveur est incomplète.' })
    }
    let body
    try { body = JSON.parse(event.body || '{}') } catch { return respond(400, { error: 'Requête invalide.' }) }
    if (!safeEqual(body.password ?? '', adminPassword)) return respond(401, { error: 'Mot de passe incorrect.' })
    return respond(200, { token: issueToken(sessionSecret) })
  }

  const sessionSecret = process.env.SESSION_SECRET
  if (!sessionSecret || !isAuthorized(event, sessionSecret)) {
    return respond(401, { error: 'Session expirée. Veuillez vous reconnecter.' })
  }

  try {
    if (path === '/payments' && method === 'GET') {
      const rows = await supabaseRequest('payments?select=id,member_name,amount,paid_at,created_at&order=paid_at.desc,created_at.desc')
      return respond(200, { payments: rows })
    }

    if (path === '/payments' && method === 'POST') {
      let body
      try { body = JSON.parse(event.body || '{}') } catch { return respond(400, { error: 'Requête invalide.' }) }
      const member_name = typeof body.name === 'string' ? body.name.trim() : ''
      const amount = Number(body.amount)
      const paid_at = typeof body.date === 'string' ? body.date : ''
      if (!member_name || member_name.length > 120) return respond(400, { error: 'Le nom doit contenir entre 1 et 120 caractères.' })
      if (!Number.isFinite(amount) || amount <= 0 || amount > 9999999999) return respond(400, { error: 'Indiquez une somme valide supérieure à zéro.' })
      if (!/^\d{4}-\d{2}-\d{2}$/.test(paid_at) || Number.isNaN(Date.parse(`${paid_at}T00:00:00Z`))) {
        return respond(400, { error: 'Indiquez une date valide.' })
      }
      const inserted = await supabaseRequest('payments?select=id,member_name,amount,paid_at,created_at', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ member_name, amount: amount.toFixed(2), paid_at }),
      })
      return respond(201, { payment: inserted[0] })
    }

    if (path === '/payments' && method === 'DELETE') {
      let body
      try { body = JSON.parse(event.body || '{}') } catch { return respond(400, { error: 'Requête invalide.' }) }
      if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.id)) return respond(400, { error: 'Paiement invalide.' })
      await supabaseRequest(`payments?id=eq.${encodeURIComponent(body.id)}`, { method: 'DELETE' })
      return respond(200, { ok: true })
    }

    return respond(404, { error: 'Route introuvable.' })
  } catch (error) {
    console.error(error)
    return respond(500, { error: error.message === 'Configuration Supabase manquante' ? 'La connexion à Supabase n’est pas configurée.' : 'Une erreur est survenue. Réessayez.' })
  }
}
