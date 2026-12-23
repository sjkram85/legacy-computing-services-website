/**
 * Pure Web Crypto Ed25519 License Key Signer for Sera.
 * Byte-for-byte compatible with:
 *   - Sera/scripts/generate-license-key.mjs (CLI signer)
 *   - Sera/src/lib/license-keys.ts (desktop/web verifier)
 *
 * Security invariant:
 * Only reads the private key PEM from Cloudflare Worker Secrets
 * (`env.SERA_LICENSE_PRIVATE_KEY_PEM`). Never hardcoded or logged.
 */

const textEncoder = new TextEncoder();
const DOMAIN_PREFIX = textEncoder.encode('sera-license-v1:');
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const MS_PER_DAY = 86_400_000;

const TIER_TO_BYTE = {
  personal: 1,
  family: 2,
  smb: 3,
};

const TIER_TO_PREFIX = {
  personal: 'SRPER',
  family: 'SRFAM',
  smb: 'SRSMB',
};

function pemToPkcs8Bytes(pem) {
  const cleaned = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Sera private key PEM is empty.');
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base32Encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function groupChunks(str, size = 5) {
  const chunks = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks.join('-');
}

export async function signSeraLicenseKey({
  tier,
  seats,
  days = 365,
  allowPerpetual = false,
  privateKeyPem,
  nowMs = Date.now(),
}) {
  const normalizedTier = String(tier || '').toLowerCase();
  const tierByte = TIER_TO_BYTE[normalizedTier];
  const prefix = TIER_TO_PREFIX[normalizedTier];
  if (!tierByte || !prefix) {
    throw new Error(`Invalid Sera tier: ${tier}`);
  }

  const rawSeats = seats === undefined || seats === null || seats === '' ? NaN : Number(seats);
  let parsedSeats;
  if (normalizedTier === 'personal') {
    parsedSeats = 1;
  } else if (normalizedTier === 'family') {
    parsedSeats = Number.isInteger(rawSeats) && rawSeats >= 1 ? Math.min(5, rawSeats) : 5;
  } else {
    parsedSeats = Number.isInteger(rawSeats) && rawSeats >= 1 ? Math.min(1000, rawSeats) : 5;
  }

  if (days === '' || days === null || !Number.isFinite(Number(days))) {
    throw new Error('Invalid license duration (days).');
  }
  const numericDays = Math.floor(Number(days));
  if (numericDays === 0 && !allowPerpetual) {
    throw new Error('Perpetual license duration requires allowPerpetual: true.');
  }
  if (numericDays < 0 || numericDays > 3650) {
    throw new Error('License duration must be between 1 and 3650 days.');
  }
  const parsedDays = numericDays;

  const issuedDay = Math.floor(nowMs / MS_PER_DAY);
  const expiresDay = parsedDays === 0 ? 0 : Math.min(65535, issuedDay + parsedDays);

  const payload = new Uint8Array(12);
  const view = new DataView(payload.buffer);
  view.setUint8(0, 0x01); // version
  view.setUint8(1, tierByte);
  view.setUint16(2, parsedSeats, false); // big-endian
  view.setUint16(4, issuedDay, false);
  view.setUint16(6, expiresDay, false);
  crypto.getRandomValues(payload.subarray(8, 12));

  const pkcs8Bytes = pemToPkcs8Bytes(privateKeyPem);
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes.buffer,
    { name: 'Ed25519' },
    false,
    ['sign']
  );

  const message = new Uint8Array(DOMAIN_PREFIX.length + payload.length);
  message.set(DOMAIN_PREFIX, 0);
  message.set(payload, DOMAIN_PREFIX.length);

  const sigBuffer = await crypto.subtle.sign('Ed25519', privateKey, message);
  const signature = new Uint8Array(sigBuffer);

  const combined = new Uint8Array(payload.length + signature.length);
  combined.set(payload, 0);
  combined.set(signature, payload.length);

  const encoded = base32Encode(combined);
  const expiresAt =
    expiresDay === 0
      ? ''
      : new Date((expiresDay + 1) * MS_PER_DAY - 1).toISOString();

  return {
    licenseKey: `${prefix}-${groupChunks(encoded, 5)}`,
    tier: normalizedTier,
    seats: parsedSeats,
    expiresAt,
  };
}
