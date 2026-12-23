import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FEET, TALL } from './Specimen'
import { SEED_ID, useGraph, worldPosition } from '../store/useGraph'

type Controls = {
  target: THREE.Vector3
  update: () => void
  addEventListener: (e: string, f: () => void) => void
  removeEventListener: (e: string, f: () => void) => void
} | null

type Goal = { center: THREE.Vector3; distance: number; until: number }

const EASE_MS = 2200

const still = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * The camera goes where the thinking is, then lets go.
 *
 * It used to refit the entire coral every time anything grew, so the further in
 * you got the smaller everything became, until the branch you had just opened
 * was a speck with a label on it. Now opening a branch frames that branch, and
 * the whole coral is one key away. The moment a hand touches the controls the
 * move is dropped: a camera that argues is worse than one that does nothing.
 */
/** The part of the screen the wandering card leaves alone: above it, or beside it when it is off to one side. */
function room() {
  const top = document.querySelector('.hud__top')?.getBoundingClientRect().bottom ?? 0
  const card = document.querySelector('.found')?.getBoundingClientRect()
  const all = { left: 0, right: window.innerWidth, top, bottom: window.innerHeight }
  if (!card) return all
  return card.left > all.right * 0.4 ? { ...all, right: card.left } : { ...all, bottom: card.top }
}

export function CameraRig() {
  const controls = useThree((s) => s.controls) as unknown as Controls
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const goal = useRef<Goal | null>(null)
  const offset = useMemo(() => new THREE.Vector3(), [])

  const selectedId = useGraph((s) => s.selectedId)
  const kids = useGraph((s) => (s.selectedId ? s.nodes[s.selectedId]?.childIds.length ?? 0 : 0))
  const frameAll = useGraph((s) => s.frameAll)
  const logOpen = useGraph((s) => s.logOpen)

  // a tall phone sees far less to either side, so it has to stand further back
  const portrait = size.width < size.height ? Math.min(1.75, 0.55 + (size.height / size.width) * 0.42) : 1

  const aim = (points: THREE.Vector3[], pad: number, near: number) => {
    const box = new THREE.Box3().setFromPoints(points)
    const center = box.getCenter(new THREE.Vector3())
    const radius = box.getSize(new THREE.Vector3()).length() / 2
    goal.current = {
      center,
      distance: Math.max(near, radius * 1.95 + pad) * portrait,
      until: performance.now() + EASE_MS,
    }
  }

  /** As close as it can be with every one of these on the screen, from the side it is being looked at. */
  const fit = (points: THREE.Vector3[]) => {
    const across = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    const back = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2)
    const seen = new THREE.Box3().setFromPoints(
      points.map((p) => new THREE.Vector3(p.dot(across), p.dot(up), p.dot(back))),
    )
    const mid = seen.getCenter(new THREE.Vector3())
    const half = seen.getSize(new THREE.Vector3()).divideScalar(2)
    const slope = Math.tan(THREE.MathUtils.degToRad(23))
    // on a phone the bars take about a third of the height, and a name needs room beside it
    const small = size.width <= 680
    const distance =
      half.z * 0.6 +
      Math.max((half.x + (small ? 1 : 2)) / (slope * (size.width / size.height)), (half.y + 1.6) / (slope * (small ? 0.62 : 0.8)))
    goal.current = {
      center: across.multiplyScalar(mid.x).add(up.multiplyScalar(mid.y)).add(back.multiplyScalar(mid.z)),
      distance: THREE.MathUtils.clamp(distance, 12, 44),
      until: performance.now() + EASE_MS,
    }
  }

  useEffect(() => {
    const { nodes, fusions, wander } = useGraph.getState()
    const ids = Object.keys(nodes)
    if (wander) {
      // the card is still on its way in, and how big it is decides everything here
      const id = window.setTimeout(() => {
        // whatever the card has not covered is all there is to stand in
        const free = room()
        const high = Math.max(0.3, (free.bottom - free.top) / size.height)
        const wide = Math.max(0.3, (free.right - free.left) / size.width)
        const spread = 2 * Math.tan(THREE.MathUtils.degToRad(23))
        const distance = Math.max((TALL + 1.6) / (spread * high), 9.4 / (spread * (size.width / size.height) * wide))
        goal.current = {
          center: new THREE.Vector3(0, FEET + TALL / 2, 0),
          distance: Math.min(26, distance),
          until: performance.now() + EASE_MS,
        }
      }, 160)
      return () => window.clearTimeout(id)
    }
    if (ids.length === 0) {
      goal.current = { center: new THREE.Vector3(0, 4.1, 0), distance: 13.75 * portrait, until: performance.now() + EASE_MS }
      return
    }
    fit([...ids.map((id) => worldPosition(nodes, id)), ...fusions.map((f) => f.position)])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameAll])

  useEffect(() => {
    if (!selectedId) return
    const { nodes, fusions } = useGraph.getState()
    const node = nodes[selectedId]
    if (node) {
      const around = [selectedId, ...node.childIds]
      // on its own a node has no size, so its stalk stands in for it
      if (node.childIds.length === 0 && node.parentId) around.push(node.parentId)
      aim(around.map((id) => worldPosition(nodes, id)), 4.5, 10)
      return
    }
    const f = fusions.find((x) => x.id === selectedId)
    if (f) {
      const from = f.parentIds.filter((p) => nodes[p] && p !== SEED_ID)
      aim([f.position, ...from.map((p) => worldPosition(nodes, p))], 5, 11)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, kids])

  useEffect(() => {
    if (!controls) return
    const drop = () => {
      goal.current = null
    }
    controls.addEventListener('start', drop)
    return () => controls.removeEventListener('start', drop)
  }, [controls])

  // the panels cover part of the water, so the middle of the picture is moved to
  // the middle of what is still showing rather than the middle of the screen
  const shift = useRef({ x: 0, y: 0, wantX: 0, wantY: 0, tick: 0 })
  useFrame((_, delta) => {
    const s = shift.current
    // asking where the panels are costs a layout, and they do not move often
    if (s.tick++ % 12 === 0) {
      const rect = (q: string) => document.querySelector(q)?.getBoundingClientRect()
      if (useGraph.getState().wander) {
        const free = room()
        s.wantX = size.width / 2 - (free.left + free.right) / 2
        s.wantY = size.height / 2 - (free.top + free.bottom) / 2
      } else if (size.width <= 680) {
        const top = rect('.hud__top')?.bottom ?? 0
        const bottom = logOpen ? size.height : (rect('.hud__dock')?.top ?? size.height)
        s.wantX = 0
        s.wantY = bottom > top ? size.height / 2 - (top + bottom) / 2 : 0
      } else {
        // only the concept card is tall enough to stand in front of anything
        const left = rect('.detail.is-concept')?.right ?? 0
        const right = rect('.log')?.left ?? size.width
        s.wantX = size.width / 2 - (left + right) / 2
        s.wantY = 0
      }
    }
    const k = still.matches ? 1 : 1 - Math.exp(-delta * 5)
    s.x += (s.wantX - s.x) * k
    s.y += (s.wantY - s.y) * k
    if (Math.abs(s.x) < 0.5 && Math.abs(s.y) < 0.5) {
      if (camera.view?.enabled) camera.clearViewOffset()
    } else {
      camera.setViewOffset(size.width, size.height, s.x, s.y, size.width, size.height)
    }

    const g = goal.current
    if (!g || !controls) return
    if (performance.now() > g.until) {
      goal.current = null
      return
    }
    // time-based, so a slow phone arrives at the same moment as a fast laptop
    const ease = still.matches ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) * 2.6)
    controls.target.lerp(g.center, ease)
    offset.copy(camera.position).sub(controls.target)
    offset.setLength(THREE.MathUtils.lerp(offset.length(), g.distance, ease))
    camera.position.copy(controls.target).add(offset)
    controls.update()
  })

  return null
}
