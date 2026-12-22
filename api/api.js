import axios from "axios";
export const API = 'https://partnercrm-api.tievista.com/api'  //http://localhost:3000/api //https://partnercrm-api.tievista.com/api

const HMAC_SECRET = 'KJTRSASDFHJMBVCDRTYJ259';

const cryptoKey = 'abcdefghijklmnopqrstuvwxyzahskmi';

const bufferToHex = async (bytes) => {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join("");
}

const createHmacSignature = async (message) => {
    const secretBytes = new TextEncoder().encode(HMAC_SECRET);
    const key = await window.crypto.subtle.importKey(
        "raw",
        secretBytes,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    )

    const messageBytes = new TextEncoder().encode(message);
    const signatureBytes = await window.crypto.subtle.sign(
        'HMAC',
        key,
        messageBytes
    );

    return bufferToHex(new Uint8Array(signatureBytes));
}

const secureClient = axios.create({
    baseURL: API,
});

secureClient.interceptors.request.use(async (config) => {
    const nonce = await bufferToHex(window.crypto.getRandomValues(new Uint8Array(16)));
    const timestamp = String(Date.now());

    let bodyString = "";
    if (config.data) {
        bodyString = typeof config.data === 'string' ? config.data : JSON.stringify(config.data);
        config.data = bodyString;
        config.headers.set('Content-Type', 'application/json');
    }

    const message = `${nonce}.${timestamp}.${bodyString}`;

    const hmac_signature = await createHmacSignature(message);

    const token = localStorage.getItem('token');
    if (token && !config.headers.get('Authorization')) {
        config.headers.set('Authorization', `Bearer ${token}`);
    }

    config.headers.set('X-HMAC-Signature', hmac_signature);
    config.headers.set('X-Nonce', nonce);
    config.headers.set('X-Timestamp', timestamp);

    return config;
})

secureClient.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        if (error.response && error.response === 429) {
            const waitTime = error.response.headers['X-Retry-After'];

            if (waitTime) {
                return res.json({ message: `Too many requests, Try Again after ${waitTime} seconds` })
            }
        }
        return Promise.reject(error);
    }
)

const bufferToBase64 = async (buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
}

const frontendEncryptRequest = async (plainTextString) => {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encodedText = new TextEncoder().encode(plainTextString);

    const cipherTextBuffer = await window.crypto.subtle.encrypt(
        {
            name: 'AES-GCM',
            cryptoKey,
            encodedText
        }
    )

    const fullCipherBuffer = new Uint8Array(cipherTextBuffer);
    const authTag = fullCipherBuffer.slice(-16);
    const actualCipherText = fullCipherBuffer.slice(0, -16);

    const combined = new Uint8Array(12 + 16 + actualCipherText.length);
    combined.set(iv, 0);
    combined.set(authTag, 12);
    combined.set(actualCipherText, 28);

    return bufferToBase64(combined);
}


const frontendDecryptResponse = async (base64Payload) => {
    // 1. Convert Base64 back to raw bytes
    const binaryString = window.atob(base64Payload);
    const data = new Uint8Array([...binaryString].map(char => char.charCodeAt(0)));

    // 2. Slice the bytes based on our agreed sizes
    const iv = data.slice(0, 12);
    const authTag = data.slice(12, 28);
    const encryptedText = data.slice(28);

    // 3. Web Crypto requires the Auth Tag to be attached to the END of the ciphertext
    const ciphertextWithTag = new Uint8Array(encryptedText.length + authTag.length);
    ciphertextWithTag.set(encryptedText, 0);
    ciphertextWithTag.set(authTag, encryptedText.length);

    // 4. Decrypt the data (Throws error if the tamper seal/Auth Tag is broken)
    const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv },
        cryptoKey,
        ciphertextWithTag
    );

    // 5. Decode the bytes back into a readable JSON string
    return new TextDecoder().decode(decryptedBuffer);
}

export default secureClient;