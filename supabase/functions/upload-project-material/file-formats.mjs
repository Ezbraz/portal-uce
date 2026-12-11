const text = new TextDecoder()
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10]
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  return n
})

function ascii(bytes, offset, length) {
  return text.decode(bytes.subarray(offset, offset + length))
}

function dimensions(width, height) {
  return (
    width > 0 &&
    height > 0 &&
    width <= 8192 &&
    height <= 8192 &&
    width * height <= 20000000
  )
}

const adam7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
]

async function pngPixels(parts, width, height, bits, interlaced) {
  const passes = (interlaced ? adam7 : [[0, 0, 1, 1]]).flatMap(
    ([x, y, dx, dy]) => {
      const columns = Math.ceil((width - x) / dx)
      const rows = Math.ceil((height - y) / dy)
      return columns > 0 && rows > 0
        ? [{ rows, stride: Math.ceil((columns * bits) / 8) + 1 }]
        : []
    },
  )
  const expected = passes.reduce(
    (total, pass) => total + pass.rows * pass.stride,
    0,
  )
  if (expected > 48 * 1024 * 1024) return false
  const stream = new Blob(parts)
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
  const reader = stream.getReader()
  let bytesSeen = 0
  let passIndex = 0
  let row = 0
  let filterAt = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return bytesSeen === expected
      const end = bytesSeen + value.length
      if (end > expected) return false
      while (filterAt < end && passIndex < passes.length) {
        if (value[filterAt - bytesSeen] > 4) return false
        const pass = passes[passIndex]
        filterAt += pass.stride
        if (++row === pass.rows) {
          passIndex++
          row = 0
        }
      }
      bytesSeen = end
    }
  } catch {
    return false
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function png(bytes, view) {
  if (!pngSignature.every((byte, index) => bytes[index] === byte)) return false
  const parts = []
  let data = false
  let palette = false
  let indexed = false
  let dataEnded = false
  let bits = 0
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const size = view.getUint32(offset)
    const end = offset + 8 + size
    if (end + 4 > bytes.length) return false
    let crc = 0xffffffff
    for (let i = offset + 4; i < end; i++)
      crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255]
    if (~crc >>> 0 !== view.getUint32(end)) return false
    const type = ascii(bytes, offset + 4, 4)
    if (!/^[a-zA-Z]{4}$/.test(type)) return false
    if (offset === 8) {
      if (
        type !== 'IHDR' ||
        size !== 13 ||
        !dimensions(view.getUint32(16), view.getUint32(20))
      )
        return false
      const depth = bytes[24]
      const color = bytes[25]
      const depths = {
        0: [1, 2, 4, 8, 16],
        2: [8, 16],
        3: [1, 2, 4, 8],
        4: [8, 16],
        6: [8, 16],
      }
      if (
        !depths[color]?.includes(depth) ||
        bytes[26] ||
        bytes[27] ||
        bytes[28] > 1
      )
        return false
      indexed = color === 3
      bits = depth * { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color]
    } else if (type === 'PLTE') {
      if (data || palette || size < 3 || size > 768 || size % 3) return false
      palette = true
    } else if (type === 'IDAT') {
      if (dataEnded || (indexed && !palette)) return false
      data ||= size > 0
      if (size) parts.push(bytes.subarray(offset + 8, end))
    } else if (type === 'IEND') {
      return (
        data &&
        size === 0 &&
        end + 4 === bytes.length &&
        pngPixels(
          parts,
          view.getUint32(16),
          view.getUint32(20),
          bits,
          Boolean(bytes[28]),
        )
      )
    } else {
      if (/^[A-Z]/.test(type)) return false
      dataEnded ||= data
    }
    offset = end + 4
  }
  return false
}

const jpegFrames = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
])
function jpeg(bytes, view) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false
  let frame = false
  let scan = false
  for (let offset = 2; offset < bytes.length;) {
    if (bytes[offset++] !== 0xff) return false
    while (bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    if (marker === 0xd9) return frame && scan && offset === bytes.length
    if (
      marker === undefined ||
      marker < 0xc0 ||
      (marker >= 0xd0 && marker <= 0xd8) ||
      offset + 2 > bytes.length
    )
      return false
    const length = view.getUint16(offset)
    if (length < 2 || offset + length > bytes.length) return false
    if (jpegFrames.has(marker)) {
      if (
        frame ||
        length < 11 ||
        length !== 8 + 3 * bytes[offset + 7] ||
        !dimensions(view.getUint16(offset + 5), view.getUint16(offset + 3))
      )
        return false
      frame = true
    }
    if (marker === 0xda) {
      if (!frame || length < 8 || length !== 6 + 2 * bytes[offset + 2])
        return false
      scan = true
      offset += length
      const start = offset
      while (offset + 1 < bytes.length) {
        if (bytes[offset] !== 0xff) offset++
        else if (
          bytes[offset + 1] === 0 ||
          (bytes[offset + 1] >= 0xd0 && bytes[offset + 1] <= 0xd7)
        )
          offset += 2
        else break
      }
      if (offset === start) return false
    } else offset += length
  }
  return false
}

function webpImage(bytes, view, type, start, size) {
  if (type === 'VP8L' && size > 5 && bytes[start] === 0x2f) {
    const info = view.getUint32(start + 1, true)
    return (
      info >>> 29 === 0 &&
      dimensions((info & 0x3fff) + 1, ((info >>> 14) & 0x3fff) + 1)
    )
  }
  if (
    type === 'VP8 ' &&
    size > 10 &&
    !(bytes[start] & 1) &&
    bytes[start + 3] === 0x9d &&
    bytes[start + 4] === 0x01 &&
    bytes[start + 5] === 0x2a
  ) {
    const partitionSize =
      (bytes[start] >> 5) | (bytes[start + 1] << 3) | (bytes[start + 2] << 11)
    return (
      partitionSize > 0 &&
      partitionSize <= size - 10 &&
      dimensions(
        view.getUint16(start + 6, true) & 0x3fff,
        view.getUint16(start + 8, true) & 0x3fff,
      )
    )
  }
  return false
}

function webp(bytes, view) {
  if (
    bytes.length < 20 ||
    ascii(bytes, 0, 4) !== 'RIFF' ||
    ascii(bytes, 8, 4) !== 'WEBP' ||
    view.getUint32(4, true) !== bytes.length - 8
  )
    return false
  const le24 = (start) =>
    bytes[start] | (bytes[start + 1] << 8) | (bytes[start + 2] << 16)
  let image = false
  let frames = 0
  let animation = false
  let animationHeader = false
  let offset = 12
  for (; offset + 8 <= bytes.length;) {
    const type = ascii(bytes, offset, 4)
    const size = view.getUint32(offset + 4, true)
    const start = offset + 8
    const end = start + size
    if (end + (size & 1) > bytes.length || (size & 1 && bytes[end] !== 0))
      return false
    if (type === 'VP8X') {
      if (
        offset !== 12 ||
        size !== 10 ||
        bytes[start] & 0xc1 ||
        !dimensions(le24(start + 4) + 1, le24(start + 7) + 1)
      )
        return false
      animation = Boolean(bytes[start] & 2)
    } else if (type === 'VP8L' || type === 'VP8 ') {
      if (image || animation || !webpImage(bytes, view, type, start, size))
        return false
      image = true
    } else if (type === 'ANIM') {
      if (!animation || animationHeader || size !== 6) return false
      animationHeader = true
    } else if (type === 'ANMF') {
      if (
        !animationHeader ||
        size < 25 ||
        !dimensions(le24(start + 6) + 1, le24(start + 9) + 1)
      )
        return false
      let frameImage = false
      let inner = start + 16
      for (; inner + 8 <= end;) {
        const frameType = ascii(bytes, inner, 4)
        const frameSize = view.getUint32(inner + 4, true)
        const next = inner + 8 + frameSize + (frameSize & 1)
        if (next > end || frameImage) return false
        if (frameType !== 'ALPH') {
          if (!webpImage(bytes, view, frameType, inner + 8, frameSize))
            return false
          frameImage = true
        }
        inner = next
      }
      if (!frameImage || inner !== end) return false
      frames++
    }
    offset = end + (size & 1)
  }
  return offset === bytes.length && (image || frames > 0)
}

function pdf(bytes) {
  if (!/^%PDF-(?:1\.[0-7]|2\.0)(?:\r\n?|\n)/.test(ascii(bytes, 0, 12)))
    return false
  const tail = ascii(bytes, Math.max(0, bytes.length - 1024), 1024)
  const entry = /startxref\s+(\d+)\s+%%EOF[\t\n\r ]*$/.exec(tail)
  const offset = Number(entry?.[1])
  if (!Number.isSafeInteger(offset) || offset < 9 || offset >= bytes.length)
    return false
  const xref = ascii(bytes, offset, 4096)
  if (
    /^xref[\t\r\n ]+\d+[\t ]+\d+[\r\n ]+\d{10}[\t ]+\d{5}[\t ]+[fn]\b/.test(
      xref,
    )
  ) {
    const trailer = ascii(bytes, Math.max(offset, bytes.length - 8192), 8192)
    const lastTrailer = trailer.lastIndexOf('trailer')
    return (
      lastTrailer >= 0 &&
      /^trailer\s*<<[\s\S]*?\/(?:Root|Prev)\b/.test(trailer.slice(lastTrailer))
    )
  }
  return /^\d+\s+\d+\s+obj\s*<<[\s\S]*?\/Type\s*\/XRef\b[\s\S]*?\bstream\b/.test(
    xref,
  )
}

const validators = {
  'image/jpeg': jpeg,
  'image/png': png,
  'image/webp': webp,
  'application/pdf': pdf,
}
export function validMaterialContent(bytes, mime) {
  if (!bytes.length || !Object.hasOwn(validators, mime)) return false
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return validators[mime](bytes, view)
}
