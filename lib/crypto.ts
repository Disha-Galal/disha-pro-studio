import { decryptLegacy } from './legacy-crypto';
import { save } from './download';
import { LIMITS } from './limits';
import { UserError } from './errors';
export const DPRO_OVERHEAD = 49;
// TPPF1: 25-byte header + Fernet base64 (57 bytes plus PKCS7-padded AES blocks).
export const LEGACY_ENVELOPE_LIMIT = 25 + 4 * Math.ceil((57 + 16 * (Math.floor(LIMITS.fileBytes / 16) + 1)) / 3);

/** Wire-compatible DPRO1; passwords and plaintext are never persisted. */
export async function cryptBytes(input: Uint8Array<ArrayBuffer>, password: string, encrypt: boolean): Promise<ArrayBuffer> {
  if (!password || (encrypt && password.length < 10)) throw new UserError('passwordShort');
  if (input.byteLength > (encrypt ? LIMITS.fileBytes : LEGACY_ENVELOPE_LIMIT)) throw new UserError('fileSize');
  if (!encrypt && new TextDecoder().decode(input.slice(0,5)) === 'TPPF1') {
    const plain = await decryptLegacy(input, password);
    if (plain.byteLength > LIMITS.fileBytes) throw new UserError('fileSize');
    return plain;
  }
  if (!encrypt && (input.byteLength < DPRO_OVERHEAD || input.byteLength > LIMITS.fileBytes + DPRO_OVERHEAD || new TextDecoder().decode(input.slice(0,5)) !== 'DPRO1')) throw new UserError('fileMismatch');
  const salt = encrypt ? crypto.getRandomValues(new Uint8Array(16)) : input.slice(5,21);
  const iv = encrypt ? crypto.getRandomValues(new Uint8Array(12)) : input.slice(21,33);
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name:'PBKDF2', salt, iterations:600000, hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['encrypt','decrypt']);
  const out = await crypto.subtle[encrypt ? 'encrypt' : 'decrypt']({ name:'AES-GCM', iv }, key, encrypt ? input : input.slice(33));
  if (!encrypt) {
    if (out.byteLength > LIMITS.fileBytes) throw new UserError('fileSize');
    return out;
  }
  const result = new Uint8Array(33 + out.byteLength);
  result.set(new TextEncoder().encode('DPRO1')); result.set(salt,5); result.set(iv,21); result.set(new Uint8Array(out),33);
  return result.buffer;
}
export async function cryptFile(file: File, password: string, encrypt: boolean) {
  if (file.size > (encrypt ? LIMITS.fileBytes : LEGACY_ENVELOPE_LIMIT)) throw new UserError('fileSize');
  const out = await cryptBytes(new Uint8Array(await file.arrayBuffer()), password, encrypt);
  save(new Blob([out]), encrypt ? file.name + '.dpro' : file.name.replace(/\.(dpro|enc)$/i,'') + '.decrypted');
}
