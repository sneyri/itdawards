import type { WorldConfig } from '../engine/types.ts'
import { characters } from './characters.ts'
import { basic } from './dialogues/basic.ts'
import { opening } from './scenario.ts'

export const content = { characters, common: basic, opening } satisfies WorldConfig
