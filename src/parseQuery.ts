// RN's URLSearchParams may ignore string input or truncate values at a second "=".
const decode = (value: string) => decodeURIComponent(value.replace(/\+/g, ' '))

export function queryOf(url: string) {
  const beforeHash = url.split('#', 1)[0]!
  const index = beforeHash.indexOf('?')
  return index < 0 ? '' : beforeHash.slice(index + 1)
}

export function parseQuery(query: string) {
  const fields = new Map<string, string>()
  for (const pair of query.split('&')) {
    const index = pair.indexOf('=')
    if (index < 0) continue
    const key = decode(pair.slice(0, index))
    const value = decode(pair.slice(index + 1))
    fields.set(key, value)
  }
  return Object.fromEntries(fields)
}
