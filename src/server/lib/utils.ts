// Generate a unique ID
export function generateId(): string {
  return crypto.randomUUID()
}

// Generate order number
export function generateOrderNumber(): string {
  const prefix = 'ORD'
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}-${random}`
}

// Generate a random password
export function generatePassword(length: number = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%'
  let password = ''
  const array = new Uint32Array(length)
  crypto.getRandomValues(array)
  for (let i = 0; i < length; i++) {
    password += chars[array[i] % chars.length]
  }
  return password
}

// Password hashing configuration
const PBKDF2_ITERATIONS = 100000
const SALT_LENGTH = 16
const KEY_LENGTH = 32

// Generate a random salt
function generateSalt(): Uint8Array {
  const salt = new Uint8Array(SALT_LENGTH)
  crypto.getRandomValues(salt)
  return salt
}

// Convert ArrayBuffer to hex string
function bufferToHex(buffer: ArrayBuffer | Uint8Array): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

// Convert hex string to Uint8Array
function hexToBuffer(hex: string): Uint8Array {
  const matches = hex.match(/.{1,2}/g)
  if (!matches) return new Uint8Array(0)
  return new Uint8Array(matches.map(byte => parseInt(byte, 16)))
}

// Hash password using PBKDF2 with salt (secure for production)
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const salt = generateSalt()

  // Import password as key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )

  // Derive key using PBKDF2
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH * 8
  )

  // Format: iterations$salt$hash
  const saltHex = bufferToHex(salt)
  const hashHex = bufferToHex(derivedBits)
  return `${PBKDF2_ITERATIONS}$${saltHex}$${hashHex}`
}

// Verify password against stored hash
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const encoder = new TextEncoder()

  // Parse stored hash format: iterations$salt$hash
  const parts = storedHash.split('$')

  // Handle legacy SHA-256 hashes (no $ separator, 64 char hex)
  if (parts.length === 1 && storedHash.length === 64) {
    const data = encoder.encode(password)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const legacyHash = bufferToHex(hashBuffer)
    return legacyHash === storedHash
  }

  if (parts.length !== 3) {
    return false
  }

  const [iterationsStr, saltHex, expectedHash] = parts
  const iterations = parseInt(iterationsStr, 10)
  const salt = hexToBuffer(saltHex)

  // Import password as key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )

  // Derive key using same parameters
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    KEY_LENGTH * 8
  )

  const computedHash = bufferToHex(derivedBits)

  // Constant-time comparison to prevent timing attacks
  if (computedHash.length !== expectedHash.length) {
    return false
  }

  let result = 0
  for (let i = 0; i < computedHash.length; i++) {
    result |= computedHash.charCodeAt(i) ^ expectedHash.charCodeAt(i)
  }

  return result === 0
}

// Format date
export function formatDate(date: Date | string): string {
  return new Date(date).toISOString()
}
