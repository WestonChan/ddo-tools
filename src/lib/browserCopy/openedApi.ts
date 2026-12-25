import type { VerifiedPair } from './verifiedFile'

interface ApiAnswer {
  status: number
  location: string | null
  body: Uint8Array<ArrayBuffer>
}

export interface GameDataApi {
  answer: (pathAndQuery: string) => ApiAnswer
}

interface GameDataApiModule {
  openGameDataApi: (
    description: VerifiedPair['description'],
    databaseFile: Uint8Array,
  ) => Promise<GameDataApi>
}

export async function openedApi({
  description,
  api,
  database,
}: VerifiedPair): Promise<GameDataApi> {
  const unpacked = new Response(
    new Blob([api]).stream().pipeThrough(new DecompressionStream('gzip')),
  )
  const moduleAddress = URL.createObjectURL(
    new Blob([await unpacked.arrayBuffer()], { type: 'text/javascript' }),
  )
  try {
    const { openGameDataApi } = (await import(
      /* @vite-ignore */ moduleAddress
    )) as GameDataApiModule
    return await openGameDataApi(description, database)
  } finally {
    URL.revokeObjectURL(moduleAddress)
  }
}
