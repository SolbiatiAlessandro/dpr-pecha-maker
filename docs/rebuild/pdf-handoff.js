// A one-use, same-origin handoff. PDF bytes never leave the browser.
const database = 'makepecha-imports', store = 'files', ttl = 60 * 60 * 1000;
export function checkPDF(file) {
  if (!file || !(/\.pdf$/i.test(file.name) || file.type === 'application/pdf')) throw Error('Choose a PDF file.');
  if (!file.size) throw Error('This PDF is empty. Choose another file.');
  if (file.size > 64 * 1024 * 1024) throw Error('Choose a PDF smaller than 64 MB.');
}
function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(database, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(store, {keyPath:'id'});
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(Error('Close other MakePecha tabs and try again.'));
  });
}
async function transaction(run) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite'), files = tx.objectStore(store);
      let value;
      tx.oncomplete = () => resolve(value);
      tx.onerror = tx.onabort = () => reject(tx.error || Error('Could not keep the PDF in this browser.'));
      run(files, result => { value = result; });
    });
  } finally { db.close(); }
}
export async function stagePDF(file) {
  checkPDF(file);
  const id = crypto.randomUUID();
  await transaction((files) => {
    const cursor = files.openCursor();
    cursor.onsuccess = () => {
      const c = cursor.result;
      if (c) { if (Date.now() - c.value.created > ttl) c.delete(); c.continue(); }
    };
    files.put({id, file, created:Date.now()});
  });
  return id;
}
export async function takePDF(id) {
  if (!/^[a-f0-9-]{36}$/.test(id || '')) return null;
  return transaction((files, done) => {
    const request = files.get(id);
    request.onsuccess = () => {
      const value = request.result;
      files.delete(id);
      done(value && Date.now() - value.created < ttl ? value.file : null);
    };
  });
}
