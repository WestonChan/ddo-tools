import { createContext } from 'react'

export const HintMarkContext = createContext<'ownClick' | 'insideButton'>('ownClick')
