export type FacetId = 'sense' | 'kind' | 'quality' | 'part' | 'context' | 'sideways'

export type Facet = {
  id: FacetId
  label: string
  color: string
  blurb: string
}

export const FACETS: Record<FacetId, Facet> = {
  sense: {
    id: 'sense',
    label: 'meaning',
    color: '#EADCC8',
    blurb: 'one of the things the word can mean',
  },
  kind: {
    id: 'kind',
    label: 'kind of thing',
    color: '#4FD99A',
    blurb: 'a narrower or wider version of it',
  },
  quality: {
    id: 'quality',
    label: 'how it is',
    color: '#FF6F9F',
    blurb: 'a word people use to describe it',
  },
  part: {
    id: 'part',
    label: 'part of it',
    color: '#FF9247',
    blurb: 'something it is made of, or belongs to',
  },
  context: {
    id: 'context',
    label: 'brings to mind',
    color: '#A97BF0',
    blurb: 'what it leads to, with your brief in mind',
  },
  sideways: {
    id: 'sideways',
    label: 'wild card',
    color: '#DCE85C',
    blurb: 'what it leads to if your brief is ignored',
  },
}

export const FACET_ORDER: FacetId[] = [
  'sense',
  'kind',
  'quality',
  'part',
  'context',
  'sideways',
]
