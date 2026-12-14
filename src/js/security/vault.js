// Criptografia dos dados com senha (Web Crypto). Funciona offline e via file://.
//
// Modelo "envelope":
//   - Uma chave aleatória (DEK, AES-GCM 256) criptografa o banco e os backups.
//   - O cofre (vault) guarda a DEK protegida duas vezes:
//       password → chave derivada da senha (PBKDF2-SHA512)
//       recovery → chave derivada do código de recuperação
//   - Trocar a senha só protege a DEK de novo: os dados não são recriptografados.
//   - Uma passkey (WebAuthn + PRF) pode virar uma terceira proteção (ver BACKLOG.md).
//
// A DEK só existe em memória depois de destravar. "Bloquear" recarrega a página.
// Sem a senha ou o código de recuperação, os dados não podem ser abertos.

const VAULT_VERSION = 1;
// Recomendação OWASP para PBKDF2-HMAC-SHA512. Cada slot guarda hash e iterações usados,
// então estes valores podem subir no futuro sem quebrar cofres existentes.
const KDF_HASH = "SHA-512";
const KDF_ITERATIONS = 210000;
const BLOB_MAGIC = "PRATENC1"; // dado criptografado: magic(8) + iv(12) + cifra
const FILE_MAGIC = "PRATFIL1"; // arquivo de backup: magic(8) + tamanho(4) + cabeçalho JSON + blob
const MIN_PASSWORD = 8;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem I, O, 0 e 1
const LS_VAULT_KEY = "pratinho-vault";

const textEncoder = new TextEncoder();

/** Cópias do cofre encontradas (IndexedDB e localStorage), sem segredos. */
let vaultCopies = [];
/** Cofre em uso e a DEK (bytes e CryptoKey). Só preenchidos depois de destravar. */
let vault = null,
  dataKeyRaw = null,
  dataKey = null;

const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

function toB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function startsWith(bytes, magic) {
  if (!bytes || bytes.length < magic.length) return false;
  for (let i = 0; i < magic.length; i++) if (bytes[i] !== magic.charCodeAt(i)) return false;
  return true;
}

/** true se os bytes são um blob criptografado pelo app. */
const isEncrypted = (bytes) => startsWith(bytes, BLOB_MAGIC);

// --- Senha e código de recuperação -------------------------------------------------

function newRecoveryCode() {
  const chars = Array.from(randomBytes(24), (b) => RECOVERY_ALPHABET[b & 31]).join("");
  return chars.match(/.{4}/g).join("-"); // 24 caracteres × 5 bits = 120 bits
}

/** Aceita o código com ou sem hífens, espaços e em minúsculas. */
const normalizeRecoveryCode = (code) =>
  String(code)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
const normalizePassword = (password) => String(password).normalize("NFC");

async function deriveKey(secret, salt, iterations, hash) {
  const base = await crypto.subtle.importKey("raw", textEncoder.encode(secret), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash, salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Protege a DEK com um segredo. Devolve um "slot" serializável para o cofre. */
async function wrapDataKey(raw, secret) {
  const salt = randomBytes(16),
    iv = randomBytes(12);
  const key = await deriveKey(secret, salt, KDF_ITERATIONS, KDF_HASH);
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: textEncoder.encode("pratinho-dek") },
    key,
    raw,
  );
  return {
    salt: toB64(salt),
    iv: toB64(iv),
    hash: KDF_HASH,
    iterations: KDF_ITERATIONS,
    wrapped: toB64(new Uint8Array(wrapped)),
  };
}

/** Recupera a DEK de um slot. Lança erro se o segredo estiver errado (AES-GCM autentica). */
async function unwrapDataKey(slot, secret) {
  const key = await deriveKey(secret, from64(slot.salt), slot.iterations, slot.hash);
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: from64(slot.iv), additionalData: textEncoder.encode("pratinho-dek") },
    key,
    from64(slot.wrapped),
  );
  return new Uint8Array(raw);
}

const importDataKey = (raw) =>
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

/** Tenta abrir um slot do cofre com um segredo digitado (senha ou código). */
function unwrapWithSecret(holder, kind, secret) {
  if (kind === "password") return unwrapDataKey(holder.password, normalizePassword(secret));
  return unwrapDataKey(holder.recovery, normalizeRecoveryCode(secret));
}

// --- Cofre --------------------------------------------------------------------------

/** Lê o cofre do IndexedDB e do localStorage. Devolve true se existir algum. */
async function loadVault() {
  if (!crypto?.subtle) throw Error("Este navegador não oferece criptografia (Web Crypto).");
  const found = [];
  try {
    const v = await withTimeout(idbGet("vault"), 5000);
    if (v) found.push(v);
  } catch {
    idbWritable = false; // não grava por cima de um IndexedDB que não conseguimos ler
  }
  try {
    const v = JSON.parse(localStorage.getItem(LS_VAULT_KEY) || "null");
    if (v) found.push(v);
  } catch {}
  // Só vale a geração mais recente: se uma troca de senha não chegou a uma das cópias, a cópia
  // antiga (com a senha antiga) é ignorada em vez de continuar abrindo os dados.
  const valid = found.filter((v) => v?.v === VAULT_VERSION);
  const newest = Math.max(...valid.map((v) => v.gen || 0));
  const seen = new Set();
  vaultCopies = valid.filter((v) => {
    const k = JSON.stringify(v);
    return (v.gen || 0) === newest && !seen.has(k) && seen.add(k);
  });
  return vaultCopies.length > 0;
}

/**
 * Grava o cofre nas duas cópias, com uma geração maior que a anterior.
 * Lança erro se nenhuma gravação der certo.
 */
async function saveVault(v) {
  v = { ...v, gen: Math.max(Date.now(), (vault?.gen || 0) + 1) };
  let ok = false;
  try {
    localStorage.setItem(LS_VAULT_KEY, JSON.stringify(v));
    ok = true;
  } catch {}
  if (idbWritable) {
    try {
      await idbPut("vault", v);
      ok = true;
    } catch {}
  }
  if (!ok) throw Error("Não foi possível gravar a senha neste navegador.");
  vault = v;
  vaultCopies = [v];
}

async function activateDataKey(v, raw) {
  vault = v;
  dataKeyRaw = raw;
  dataKey = await importDataKey(raw);
}

/** Cria o cofre na primeira vez. Devolve o código de recuperação (mostrar uma única vez). */
async function createVault(password) {
  const raw = randomBytes(32);
  const code = newRecoveryCode();
  const v = {
    v: VAULT_VERSION,
    createdAt: Date.now(),
    password: await wrapDataKey(raw, normalizePassword(password)),
    recovery: await wrapDataKey(raw, normalizeRecoveryCode(code)),
  };
  await saveVault(v);
  await activateDataKey(v, raw);
  return code;
}

/** Destrava com a senha ("password") ou o código de recuperação ("recovery"). */
async function unlockVault(secret, kind) {
  for (const v of vaultCopies) {
    try {
      await activateDataKey(v, await unwrapWithSecret(v, kind, secret));
      return true;
    } catch {}
  }
  return false;
}

/** Confere a senha atual sem trocar a chave em uso (para ações sensíveis). */
async function checkPassword(password) {
  try {
    await unwrapWithSecret(vault, "password", password);
    return true;
  } catch {
    return false;
  }
}

async function changePassword(newPassword) {
  await saveVault({
    ...vault,
    password: await wrapDataKey(dataKeyRaw, normalizePassword(newPassword)),
  });
}

/** Gera um novo código de recuperação; o anterior deixa de funcionar. */
async function regenerateRecoveryCode() {
  const code = newRecoveryCode();
  await saveVault({
    ...vault,
    recovery: await wrapDataKey(dataKeyRaw, normalizeRecoveryCode(code)),
  });
  return code;
}

// --- Dados criptografados -----------------------------------------------------------

/**
 * Criptografa bytes com a DEK. `context` entra como dado autenticado (AAD): um blob só abre
 * no mesmo contexto (ex.: a data de gravação), o que impede trocar cópias de lugar.
 */
async function encryptBlob(bytes, context, key = dataKey) {
  const iv = randomBytes(12);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: textEncoder.encode(context) },
      key,
      bytes,
    ),
  );
  const out = new Uint8Array(8 + 12 + cipher.length);
  out.set(textEncoder.encode(BLOB_MAGIC), 0);
  out.set(iv, 8);
  out.set(cipher, 20);
  return out;
}

async function decryptBlob(blob, context, key = dataKey) {
  if (!isEncrypted(blob)) throw Error("Dado não criptografado");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: blob.subarray(8, 20), additionalData: textEncoder.encode(context) },
    key,
    blob.subarray(20),
  );
  return new Uint8Array(plain);
}

// --- Arquivos de backup (.pratinho) ---------------------------------------------------

/**
 * Monta um arquivo de backup autossuficiente: leva no cabeçalho a DEK protegida pela senha e
 * pelo código de recuperação vigentes, para abrir em outro navegador ou depois de trocar a senha.
 */
async function packBackupFile(sqliteBytes) {
  const header = textEncoder.encode(
    JSON.stringify({ v: VAULT_VERSION, password: vault.password, recovery: vault.recovery }),
  );
  const blob = await encryptBlob(sqliteBytes, "pratinho-file");
  const out = new Uint8Array(8 + 4 + header.length + blob.length);
  out.set(textEncoder.encode(FILE_MAGIC), 0);
  new DataView(out.buffer).setUint32(8, header.length);
  out.set(header, 12);
  out.set(blob, 12 + header.length);
  return out;
}

/**
 * Abre um arquivo de backup. Um .sqlite comum volta como está. Um .pratinho é aberto com a
 * chave atual ou, se for de outra senha, com o segredo pedido por `askSecret(erro)`.
 * Devolve os bytes do SQLite, ou null se a pessoa cancelar.
 */
async function openBackupFile(bytes, askSecret) {
  if (!startsWith(bytes, FILE_MAGIC)) return bytes;
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + size)));
  const blob = bytes.subarray(12 + size);
  try {
    return await decryptBlob(blob, "pratinho-file");
  } catch {}
  let error = "";
  for (;;) {
    const secret = await askSecret(error);
    if (secret === null) return null;
    for (const kind of ["password", "recovery"]) {
      try {
        const key = await importDataKey(await unwrapWithSecret(header, kind, secret));
        return await decryptBlob(blob, "pratinho-file", key);
      } catch {}
    }
    error = "Senha ou código incorreto para este backup.";
  }
}
