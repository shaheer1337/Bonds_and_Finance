/** Progress kept in the browser between visits. */
export const SAVED = {
  /** Deep dives read to their last slide. */
  dives: 'plain-bond.finished',
  /** Questions joining two dives that have been answered. */
  links: 'plain-bond.links',
  /** Holds 'main' once the intro has been read to the end. */
  intro: 'plain-bond.intro',
}

export function loadSet(key: string): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return new Set(Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : [])
  } catch {
    return new Set()
  }
}

/** The set with one more id, saved. Returns the same set when nothing changed. */
export function addTo(key: string, current: Set<string>, id: string): Set<string> {
  if (current.has(id)) return current
  const next = new Set(current).add(id)
  try {
    localStorage.setItem(key, JSON.stringify([...next]))
  } catch {
    // Private windows may refuse storage; progress then lasts for this visit only.
  }
  return next
}
