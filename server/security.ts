import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || RUNTIME_SESSION_SECRET;
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyScryptPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const expected = Buffer.from(hexDigest, 'hex');
  const actual = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function verifyPlaintextConstantTime(input: string, secret: string): boolean {
  const key = getSessionSecret();
  const inputDigest = crypto.createHmac('sha256', key).update(input).digest();
  const secretDigest = crypto.createHmac('sha256', key).update(secret).digest();
  return crypto.timingSafeEqual(inputDigest, secretDigest);
}

export interface SessionPayload {
  sub: 'teacher';
  jti: string;
  iat: number;
  exp: number;
}

const revokedTokenIds = new Set<string>();

export function issueSessionToken(ttlSeconds = 12 * 60 * 60): {
  token: string;
  expiresAt: string;
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: 'teacher',
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (parsed.sub !== 'teacher' || !parsed.jti || !parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    if (Math.floor(Date.now() / 1000) >= parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function revokeSessionToken(jti: string): void {
  revokedTokenIds.add(jti);
  if (revokedTokenIds.size > 2000) {
    const first = revokedTokenIds.values().next().value;
    if (first) revokedTokenIds.delete(first);
  }
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const cleanIp = ip.replace(/^::ffff:/i, '');
  if (net.isIPv4(cleanIp)) {
    const octets = cleanIp.split('.').map(Number);
    if (octets.length !== 4 || octets.some((o) => Number.isNaN(o))) return true;
    const [a, b] = octets;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(cleanIp)) {
    const lower = cleanIp.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80')) return true;
    return false;
  }
  return true;
}

export async function validateSafeWebhookUrl(
  rawUrl: string
): Promise<{ valid: true; url: URL } | { valid: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'URL do webhook inválida.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      reason: 'O webhook deve usar protocolo http:// ou https://.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return {
      valid: false,
      reason: 'Endereços locais ou internos não são permitidos como webhook.',
    };
  }

  if (net.isIP(hostname) && isPrivateOrLoopbackIp(hostname)) {
    return {
      valid: false,
      reason: 'IPs privados ou de loopback não são permitidos como webhook.',
    };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      return { valid: false, reason: 'Não foi possível resolver o domínio do webhook.' };
    }
    for (const record of records) {
      if (isPrivateOrLoopbackIp(record.address)) {
        return {
          valid: false,
          reason: 'O domínio informado resolve para uma rede privada bloqueada.',
        };
      }
    }
  } catch {
    return {
      valid: false,
      reason: 'Falha ao verificar DNS do domínio do webhook.',
    };
  }

  return { valid: true, url: parsed };
}
