// Armazenamento persistente no IndexedDB ('pratinho-storage', store 'data').
//
// Chaves usadas:
//   'sqlite'          → bytes do banco atual (ver save() em database.js)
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

async function idbRead() {
  let d = await openStore();
  return new Promise((resolve, reject) => {
    let r = d.transaction("data").objectStore("data").get("sqlite");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function idbWrite(value) {
  let d = await openStore();
  return new Promise((resolve, reject) => {
    let t = d.transaction("data", "readwrite");
    t.objectStore("data").put(value, "sqlite");
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
