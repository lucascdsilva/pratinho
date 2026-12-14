// Armazenamento persistente no IndexedDB ('pratinho-storage', store 'data').
//
// Chaves usadas:
//   'sqlite'          → bytes do banco atual (ver save() em database.js)
//   'sqlite-saved-at' → quando 'sqlite' foi salvo (ms); decide entre esta cópia e a do localStorage
//   'vault'           → cofre com a chave dos dados protegida (ver security/vault.js)
//   'backup-settings' → { enabled, lastExternal }
//   'backup-folder'   → FileSystemDirectoryHandle da pasta externa
//   'backup-history'  → [{ id, time, reason, bytes }] (até 30 versões)

let idbPromise;

function openStore() {
  return (idbPromise ||= new Promise((resolve, reject) => {
    try {
      let r = indexedDB.open("pratinho-storage", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("data");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("Bloqueado"));
    } catch (e) {
      reject(e);
    }
  }));
}

/**
 * Lê o banco salvo e quando foi salvo. Devolve undefined se não houver banco.
 * Cópias de versões antigas não têm data: savedAt = 0.
 */
async function idbRead() {
  let d = await openStore();
  return new Promise((resolve, reject) => {
    let t = d.transaction("data"),
      s = t.objectStore("data"),
      bytes = s.get("sqlite"),
      savedAt = s.get("sqlite-saved-at");
    t.oncomplete = () =>
      resolve(
        bytes.result ? { bytes: bytes.result, savedAt: Number(savedAt.result) || 0 } : undefined,
      );
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** Grava o banco e a data na mesma transação (as duas chaves mudam juntas ou nenhuma muda). */
async function idbWrite(bytes, savedAt) {
  let d = await openStore();
  return new Promise((resolve, reject) => {
    let t = d.transaction("data", "readwrite"),
      s = t.objectStore("data");
    s.put(bytes, "sqlite");
    s.put(savedAt, "sqlite-saved-at");
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

/** Rejeita se a promessa não terminar no prazo (o IndexedDB pode travar ao abrir). */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(Error("timeout")), ms)),
  ]);
}

async function idbGet(key) {
  const d = await openStore();
  return new Promise((resolve, reject) => {
    const t = d.transaction("data"),
      r = t.objectStore("data").get(key);
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

async function idbPut(key, value) {
  const d = await openStore();
  return new Promise((resolve, reject) => {
    const t = d.transaction("data", "readwrite");
    t.objectStore("data").put(value, key);
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
