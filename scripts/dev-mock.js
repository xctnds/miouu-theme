process.env.VITE_MOCK = '1'
import { createServer } from 'vite'

const server = await createServer()
await server.listen()
server.printUrls()
