export const isSea = () => false
export const getAssetKeys = () => []
export function getAsset() { throw Error('Windows resource unavailable on Android') }

const table = Uint32Array.from({length:256}, (_, value) => {
  for (let i=0; i<8; i++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0)
  return value
})

export function crc32(bytes) {
  let crc = -1
  for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8)
  return (~crc) >>> 0
}
