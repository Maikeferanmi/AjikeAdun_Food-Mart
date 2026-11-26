const {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual
} = require('node:crypto');
const { promisify } = require('node:util');

const scryptAsync = promisify(scrypt);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PASSWORD_HASH_BYTES = 64;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, PASSWORD_HASH_BYTES, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  });
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const [saltHex, hashHex] = String(storedHash || '').split(':');
  if (!/^[\da-f]{32}$/i.test(saltHex || '') ||
      !/^[\da-f]{128}$/i.test(hashHex || '')) {
    return false;
  }

  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024
  });
  return timingSafeEqual(expected, actual);
}

function digestToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSession(req, db) {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith('ajike_admin_session='));
  if (!cookie) return null;

  const token = cookie.slice('ajike_admin_session='.length);
  if (!/^[\w-]{40,60}$/.test(token)) return null;

  const row = db.prepare(`
    SELECT s.token_hash, s.csrf_token, s.expires_at, a.id, a.email, a.role
    FROM sessions s
    JOIN admins a ON a.id = s.admin_id
    WHERE s.token_hash = ?
  `).get(digestToken(token));
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
    return null;
  }

  return {
    tokenHash: row.token_hash,
    csrfToken: row.csrf_token,
    expiresAt: row.expires_at,
    user: { id: row.id, email: row.email, role: row.role }
  };
}

function createSession(db, adminId) {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  db.prepare(`
    INSERT INTO sessions (token_hash, admin_id, csrf_token, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(digestToken(token), adminId, csrfToken, expiresAt, now);
  return { token, csrfToken, expiresAt };
}

function cookieOptions(isProduction) {
  return [
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    ...(isProduction ? ['Secure'] : [])
  ].join('; ');
}

function setSessionCookie(res, token, isProduction) {
  res.setHeader('Set-Cookie', `ajike_admin_session=${token}; ${cookieOptions(isProduction)}`);
}

function clearSessionCookie(res, isProduction) {
  res.setHeader('Set-Cookie', [
    'ajike_admin_session=',
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
    ...(isProduction ? ['Secure'] : [])
  ].join('; '));
}

function safeTokenEqual(expected, supplied) {
  if (typeof supplied !== 'string') return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer);
}

module.exports = {
  createSession,
  clearSessionCookie,
  digestToken,
  hashPassword,
  readSession,
  safeTokenEqual,
  setSessionCookie,
  verifyPassword
};
