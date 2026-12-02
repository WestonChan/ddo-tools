import { createContext } from 'react'
import { EMPTY_SOCKET_PICKS_INPUT, type SocketPicksInput } from '../components/detail/socketPicks'

export const SocketPicksContext = createContext<SocketPicksInput>(EMPTY_SOCKET_PICKS_INPUT)
