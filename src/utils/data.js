import Papa from 'papaparse'
export const regions = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'Oceania',
  'South America',
]
export const yearLabel = (y) =>
  y < 0 ? (-y).toLocaleString('en-US') + ' BCE' : String(y)
export const fmt = (v) => (v == null ? 'N/A' : v.toLocaleString('en-US'))
export const short = (v) =>
  v == null
    ? 'N/A'
    : Intl.NumberFormat('en-US', {
        notation: 'compact',
        maximumFractionDigits: 3,
      }).format(v)
export const growth = (a, b) =>
  a > 0 && b != null ? ((b - a) / a) * 100 : null
export function parse(csv, geo) {
  const { data, errors, meta } = Papa.parse(csv, {
    header: true,
    skipEmptyLines: 'greedy',
  })
  if (errors.length || meta.fields.join() !== 'Entity,Code,Year,Population')
    throw Error('Unexpected CSV format')
  const series = new Map(),
    codes = new Map(),
    years = new Set()
  for (const { Entity: name, Code, Year, Population } of data) {
    const y = Number(Year),
      v = Number(Population)
    if (
      !name ||
      !Year.trim() ||
      !Number.isInteger(y) ||
      !Number.isSafeInteger(v) ||
      v < 0
    )
      throw Error('Invalid record for ' + name)
    years.add(y)
    if (!series.has(name)) series.set(name, new Map())
    if (series.get(name).has(y)) throw Error('Duplicate year for ' + name)
    series.get(name).set(y, Population.trim() ? v : null)
    if (/^[A-Z]{3}$/.test(Code) || Code === 'OWID_KOS') {
      if (codes.has(Code) && codes.get(Code) !== name)
        throw Error('Ambiguous country code')
      codes.set(Code, name)
    }
  }
  const countries = [...codes.values()].sort()
  const features = geo.features
    .filter((f) => f.properties.iso3 !== 'ATA')
    .map((f) => {
      const p = f.properties,
        code = p.iso3 === 'KOS' ? 'OWID_KOS' : p.iso3_eh
      return { ...f, name: codes.get(code), code }
    })
  const mapped = new Set(features.map((f) => f.name).filter(Boolean))
  const value = (n, y) => series.get(n)?.get(y) ?? null
  return {
    countries,
    features,
    mapped,
    value,
    years: [...years].sort((a, b) => a - b),
  }
}
export function ranked(names, y, value) {
  return names
    .filter((n) => value(n, y) != null)
    .sort((a, b) => value(b, y) - value(a, y))
}
export const initial = {
  start: 1950,
  end: 2023,
  year: 2023,
  names: ['Indonesia', 'India'],
  top: 10,
  log: false,
  world: false,
}
export function change(s, a) {
  switch (a.type) {
    case 'select':
      return {
        ...s,
        names: [a.name, ...s.names.filter((n) => n !== a.name)].slice(0, 5),
        world: false,
      }
    case 'remove':
      return s.names.length === 1
        ? s
        : { ...s, names: s.names.filter((n) => n !== a.name) }
    case 'year':
      return {
        ...s,
        year: a.y,
        start: Math.min(s.start, a.y),
        end: Math.max(s.end, a.y),
      }
    case 'range':
      return {
        ...s,
        start: a.start,
        end: a.end,
        year: Math.max(a.start, Math.min(a.end, s.year)),
      }
    default:
      return { ...s, ...a }
  }
}
