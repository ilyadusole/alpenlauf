// Reads the .bin files: gzip, a JSON head, and whole numbers stored as steps from the one before.

export async function unpack(buffer) {
  const b = new Uint8Array(buffer)
  // Some servers have already undone the gzip.
  return b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : buffer
}

/** The head of an unpacked file, its bytes, and a way to read `n` numbers that start at byte `at`. */
export function open(buffer) {
  const from = 4 + new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, from - 4))), bytes = new Uint8Array(buffer, from)
  // Each step is split into its low, middle and high byte.
  const numbers = (at, n) => {
    const out = new Int32Array(n)
    for (let i = 0, last = 0; i < n; i++) {
      const z = bytes[at + i] | (bytes[at + n + i] << 8) | (bytes[at + 2 * n + i] << 16)
      out[i] = last += z & 1 ? -((z + 1) >> 1) : z >> 1
    }
    return out
  }
  return { head, bytes, numbers }
}
