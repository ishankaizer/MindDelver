const KEY_STORAGE = 'bhulandar.llm_key'

export function getLlmKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? ''
  } catch {
    return ''
  }
}

export function setLlmKey(value: string) {
  try {
    if (value.trim()) localStorage.setItem(KEY_STORAGE, value.trim())
    else localStorage.removeItem(KEY_STORAGE)
  } catch {
    /* private mode, nothing to do */
  }
}

export function llmIsConfigured(): boolean {
  return getLlmKey().length > 8
}

function extractJson(text: string): { title: string; body: string } | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = (fenced ? fenced[1] : text).trim()
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1))
    if (typeof parsed.title === 'string' && typeof parsed.body === 'string') {
      return { title: parsed.title, body: parsed.body }
    }
  } catch {
    return null
  }
  return null
}

/** Why the last call failed, so a bad key does not look like a key that works. */
let problem = ''
export const llmProblem = () => problem

function refusal(status: number): string {
  if (status === 400 || status === 401 || status === 403) return 'the key was refused'
  if (status === 429) return 'the key is out of quota'
  return `the model answered with an error (${status})`
}

/** Long enough for a slow model, short enough that nobody sits looking at a dead button. */
const patience = () => AbortSignal.timeout(20000)

async function callGemini(apiKey: string, prompt: string): Promise<string | null> {
  const res = await fetch(
    // the alias, not a numbered model: numbered ones get switched off
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
    {
      method: 'POST',
      signal: patience(),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    },
  )
  if (!res.ok) throw new Error(refusal(res.status))
  const json = await res.json()
  return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null
}

async function callAnthropic(apiKey: string, prompt: string): Promise<string | null> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: patience(),
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) throw new Error(refusal(res.status))
  const json = await res.json()
  return json?.content?.[0]?.text ?? null
}

export async function llmConcept(
  labels: string[],
  crossings: string[],
  brief: string,
): Promise<{ title: string; body: string } | null> {
  const apiKey = getLlmKey()
  if (!apiKey) return null

  const prompt = `You are helping an industrial designer break out of a narrow idea.

Brief: ${brief}
They have combined these concepts: ${labels.join(', ')}
Words that sit at the semantic crossing of those concepts: ${crossings.join(', ') || 'none found'}

Invent ONE specific, physical, buildable design move that genuinely fuses all of those concepts. Be concrete about form, material and gesture. It should be surprising but sketchable, not a slogan. Two or three sentences. Never use an em dash.

Reply with only JSON: {"title": "3 to 5 word name", "body": "the description"}`

  try {
    const text = apiKey.startsWith('sk-ant-')
      ? await callAnthropic(apiKey, prompt)
      : await callGemini(apiKey, prompt)
    const concept = text ? extractJson(text) : null
    problem = concept ? '' : 'the model answered, but not with a concept'
    return concept
  } catch (err) {
    problem = err instanceof Error && !(err instanceof TypeError) ? err.message : 'the model could not be reached'
    return null
  }
}
