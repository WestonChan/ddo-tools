import { createLogger, createServer } from 'vite'

export async function startDevelopmentServer(options, modules) {
  const logger = options.customLogger ?? createLogger(options.logLevel)
  const errors = []
  let isReady = false
  const server = await createServer({
    ...options,
    customLogger: {
      ...logger,
      error(message, details) {
        errors.push(message)
        logger.error(message, details)
      },
    },
    plugins: [
      ...(options.plugins ?? []),
      {
        name: 'development-readiness',
        configureServer(developmentServer) {
          developmentServer.middlewares.use((request, response, next) => {
            if (request.url !== '/__development_ready') return next()
            response.statusCode = isReady ? 200 : 503
            response.end(isReady ? 'ready' : 'warming')
          })
        },
      },
    ],
  })
  try {
    if (server.httpServer) await server.listen()
    const results = await Promise.all(modules.map((path) => server.transformRequest(path)))
    if (results.some((result) => !result))
      throw new Error('An entry module could not be transformed')
    await server.environments.client.waitForRequestsIdle()
    if (errors.length) throw new Error(`Module transformation failed:\n${errors.join('\n')}`)
    isReady = true
    return server
  } catch (error) {
    await server.close()
    throw error
  }
}
