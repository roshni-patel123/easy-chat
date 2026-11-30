/**
 * End-to-End Encryption (E2EE) client module
 * ECDH P-256 + AES-GCM via Web Crypto API.
 * Private keys never leave the browser (IndexedDB).
 */
(function (global) {
  const DB_NAME = 'chat_mvc_e2ee';
  const DB_VERSION = 1;
  const STORE = 'keys';
  const ALG = 'ECDH-P256+AES-GCM';
  const VERSION = 1;

  function bufToBase64(buffer) {
    const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer.buffer || buffer);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary);
  }

  function base64ToBuf(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'userId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
  }

  async function idbGet(userId) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(String(userId));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbPut(record) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const req = tx.objectStore(STORE).put(record);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async function generateIdentityKeyPair() {
    return crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );
  }

  async function exportPublicKeyJwk(publicKey) {
    return crypto.subtle.exportKey('jwk', publicKey);
  }

  async function importPublicKeyJwk(jwk) {
    return crypto.subtle.importKey(
      'jwk',
      typeof jwk === 'string' ? JSON.parse(jwk) : jwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      []
    );
  }

  async function exportPrivateKeyJwk(privateKey) {
    return crypto.subtle.exportKey('jwk', privateKey);
  }

  async function importPrivateKeyJwk(jwk) {
    return crypto.subtle.importKey(
      'jwk',
      typeof jwk === 'string' ? JSON.parse(jwk) : jwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits', 'deriveKey']
    );
  }

  async function deriveWrappingKey(privateKey, publicKey) {
    const bits = await crypto.subtle.deriveBits(
      { name: 'ECDH', public: publicKey },
      privateKey,
      256
    );
    return crypto.subtle.importKey(
      'raw',
      bits,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function aesEncrypt(key, plaintextBytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      plaintextBytes
    );
    return {
      iv: bufToBase64(iv),
      ciphertext: bufToBase64(ciphertext)
    };
  }

  async function aesDecrypt(key, ivB64, ciphertextB64) {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(base64ToBuf(ivB64)) },
      key,
      base64ToBuf(ciphertextB64)
    );
    return plain;
  }

  async function generateContentKey() {
    return crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  }

  async function exportRawKey(key) {
    return crypto.subtle.exportKey('raw', key);
  }

  async function importRawAesKey(raw) {
    return crypto.subtle.importKey(
      'raw',
      raw,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  const E2EE = {
    ready: false,
    userId: null,
    privateKey: null,
    publicKey: null,
    publicKeyJwk: null,

    isSupported() {
      return Boolean(global.crypto?.subtle && global.indexedDB);
    },

    async init(userId) {
      if (!this.isSupported()) {
        throw new Error('Web Crypto / IndexedDB not available in this browser.');
      }
      this.userId = Number(userId);

      const stored = await idbGet(this.userId);
      if (stored?.privateKeyJwk && stored?.publicKeyJwk) {
        this.privateKey = await importPrivateKeyJwk(stored.privateKeyJwk);
        this.publicKey = await importPublicKeyJwk(stored.publicKeyJwk);
        this.publicKeyJwk = stored.publicKeyJwk;
      } else {
        const pair = await generateIdentityKeyPair();
        this.privateKey = pair.privateKey;
        this.publicKey = pair.publicKey;
        this.publicKeyJwk = await exportPublicKeyJwk(pair.publicKey);
        const privateKeyJwk = await exportPrivateKeyJwk(pair.privateKey);
        await idbPut({
          userId: String(this.userId),
          publicKeyJwk: this.publicKeyJwk,
          privateKeyJwk,
          createdAt: new Date().toISOString()
        });
      }

      this.ready = true;
      return {
        publicKey: JSON.stringify(this.publicKeyJwk),
        e2eeEnabled: true
      };
    },

    getPublicKeyString() {
      return this.publicKeyJwk ? JSON.stringify(this.publicKeyJwk) : null;
    },

    chatSupportsE2ee(chat) {
      if (!chat?.members?.length || !this.ready) return false;
      const others = chat.members.filter((m) => Number(m.id) !== Number(this.userId));
      if (chat.type === 'direct' && !others.length) return false;
      const targets = chat.type === 'direct' ? others : others;
      if (!targets.length && chat.type === 'group') return Boolean(this.getPublicKeyString());
      return targets.every((m) => Boolean(m.publicKey) && m.e2eeEnabled !== false);
    },

    async encryptPayloadForChat(plaintext, members, existingContentKey = null) {
      if (!this.ready) throw new Error('E2EE not initialized');
      const text = String(plaintext ?? '');
      const contentKey = existingContentKey || await generateContentKey();
      const encoded = new TextEncoder().encode(text);
      const { iv, ciphertext } = await aesEncrypt(contentKey, encoded);
      const rawContentKey = await exportRawKey(contentKey);

      const wrappedKeys = {};
      const uniqueMembers = [];
      const seen = new Set();
      (members || []).forEach((m) => {
        const id = Number(m.id);
        if (!seen.has(id)) {
          seen.add(id);
          uniqueMembers.push(m);
        }
      });

      for (const member of uniqueMembers) {
        if (!member.publicKey) {
          throw new Error(`Missing public key for user ${member.username || member.id}`);
        }
        const theirPub = await importPublicKeyJwk(member.publicKey);
        const wrapKey = await deriveWrappingKey(this.privateKey, theirPub);
        const wrapped = await aesEncrypt(wrapKey, rawContentKey);
        wrappedKeys[String(member.id)] = wrapped;
      }

      return {
        body: ciphertext,
        contentKey,
        metadata: {
          e2ee: true,
          v: VERSION,
          alg: ALG,
          iv,
          senderPublicKey: this.getPublicKeyString(),
          wrappedKeys
        }
      };
    },

    async encryptTextForChat(plaintext, members) {
      const result = await this.encryptPayloadForChat(plaintext, members);
      return { body: result.body, metadata: result.metadata };
    },

    async decryptMessage(message) {
      const meta = message?.metadata;
      if (!meta?.e2ee) return message;

      try {
        if (!this.ready) throw new Error('E2EE not ready');
        const myWrap = meta.wrappedKeys?.[String(this.userId)];
        if (!myWrap?.iv || !myWrap?.ciphertext) {
          throw new Error('No wrapped key for this device/user');
        }

        const senderPubJwk = meta.senderPublicKey;
        if (!senderPubJwk) throw new Error('Missing sender public key');
        const senderPub = await importPublicKeyJwk(senderPubJwk);
        const wrapKey = await deriveWrappingKey(this.privateKey, senderPub);
        const rawContentKey = await aesDecrypt(wrapKey, myWrap.iv, myWrap.ciphertext);
        const contentKey = await importRawAesKey(rawContentKey);
        const plainBuf = await aesDecrypt(contentKey, meta.iv, message.body);
        const plainText = new TextDecoder().decode(plainBuf);

        return {
          ...message,
          body: plainText,
          _e2eeDecrypted: true,
          _e2eeContentKey: contentKey,
          metadata: { ...meta }
        };
      } catch (err) {
        console.warn('E2EE decrypt failed:', err.message);
        return {
          ...message,
          body: 'Unable to decrypt this message',
          _e2eeFailed: true,
          metadata: { ...(message.metadata || {}), e2ee: true }
        };
      }
    },

    async encryptFile(file, existingContentKey = null) {
      const contentKey = existingContentKey || await generateContentKey();
      const bytes = await file.arrayBuffer();
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        contentKey,
        bytes
      );
      const encFile = new File(
        [ciphertext],
        `${(file.name || 'file').replace(/\.enc$/i, '')}.enc`,
        { type: 'application/octet-stream' }
      );
      return {
        file: encFile,
        fileIv: bufToBase64(iv),
        contentKey,
        originalName: file.name,
        originalType: file.type || 'application/octet-stream',
        originalSize: file.size
      };
    },

    async decryptToObjectUrl(encryptedUrl, contentKey, fileIv, mimeType) {
      const response = await fetch(encryptedUrl, { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to download encrypted media');
      const encBuf = await response.arrayBuffer();
      const plainBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(base64ToBuf(fileIv)) },
        contentKey,
        encBuf
      );
      const blob = new Blob([plainBuf], { type: mimeType || 'application/octet-stream' });
      return URL.createObjectURL(blob);
    }
  };

  global.ChatE2EE = E2EE;
})(window);
