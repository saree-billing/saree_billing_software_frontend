const MAX_ADDRESS_LINES = 3

/** Format any stored address into at most three line-broken parts for display and print. */
export function formatAddressLines(value: string | undefined): string[] {
  const parts = (value ?? '')
    .split(/[,\r\n]+/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  if (!parts.length) return []

  parts[parts.length - 1] = parts[parts.length - 1].replace(/\.+$/, '').trim()
  if (!parts[parts.length - 1]) parts.pop()
  if (!parts.length) return []

  const lineCount = Math.min(MAX_ADDRESS_LINES, parts.length)
  const baseSize = Math.floor(parts.length / lineCount)
  const extraLines = parts.length % lineCount
  const lines: string[] = []
  let index = 0

  for (let lineIndex = 0; lineIndex < lineCount; lineIndex += 1) {
    const size = baseSize + (lineIndex < extraLines ? 1 : 0)
    const line = parts.slice(index, index + size).join(',')
    index += size
    lines.push(lineIndex < lineCount - 1 ? `${line},` : line)
  }

  return lines
}

export function formatAddressText(value: string | undefined): string {
  return formatAddressLines(value).join('\n')
}
