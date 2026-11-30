import { jump } from './frames'
import type { Sprite } from './frames'

export function clipDuration(clip: readonly Sprite[]) {
  return clip.reduce((total, frame) => total + frame.ms, 0)
}

export function frameIndexAt(clip: readonly Sprite[], elapsed: number) {
  let remaining = elapsed
  for (let index = 0; index < clip.length - 1; index += 1) {
    remaining -= clip[index].ms
    if (remaining < 0) return index
  }
  return clip.length - 1
}

export const jumpPreparation = jump.slice(0, 3)
export const jumpAir = jump.slice(3, 8)
export const jumpRecovery = jump.slice(8)
export const jumpPreparationMs = clipDuration(jumpPreparation)
export const jumpRecoveryMs = clipDuration(jumpRecovery)
