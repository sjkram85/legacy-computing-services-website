/**
 * Pure Web Crypto Ed25519 license signer for Speculum Form Pro.
 * Produces SFPRO-<payloadB64>.<sigB64> keys compatible with Web Crypto and Node verification.
 */

const textEncoder = new TextEncoder();

export function pemToPkcs8Bytes(pem) {
  const cleaned = String(pem || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Private key PEM is empty.');
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function randomHexId(byteLength = 4) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    out += buf[i].toString(16).padStart(2, '0');
  }
  return out;
}

export async function signProLicenseKey({
  email,
  privateKeyPem,
  issuedDate,
  id,
}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('A valid buyer email is required to issue a license key.');
  }

  const pkcs8Bytes = pemToPkcs8Bytes(privateKeyPem);
  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8Bytes.buffer,
    { name: 'Ed25519' },
    false,
    ['sign']
  );

  const payload = {
    t: 'pro',
    e: normalizedEmail,
    i: issuedDate || new Date().toISOString().slice(0, 10),
    id: id || randomHexId(4),
  };

  const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signatureBuffer = await crypto.subtle.sign(
    'Ed25519',
    privateKey,
    textEncoder.encode(payloadB64)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(signatureBuffer));

  return `SFPRO-${payloadB64}.${sigB64}`;
}
