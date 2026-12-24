import { createContext } from 'react'

export const NoteFocusContext = createContext<'ownTabStop' | 'insideButton'>('ownTabStop')
