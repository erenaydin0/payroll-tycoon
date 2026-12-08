// Shared by every script in tools/screens that starts its own Vite dev server.
import { connect } from 'node:net'

const answers = (port, host) => new Promise((resolve) => {
  const socket = connect({ port, host })
  socket.once('connect', () => { socket.destroy(); resolve(true) })
  socket.once('error', () => resolve(false))
  socket.setTimeout(1000, () => { socket.destroy(); resolve(false) })
})

/**
 * Throws, naming the port, when something already listens on it. With --strictPort Vite would refuse too, but a stale
 * server on the port (an earlier run's vite, an old worktree) would otherwise be talked to as if it were ours: old code,
 * old saves. Call before spawning vite; SCREENS_PORT picks another port.
 */
export async function assertPortFree(port) {
  for (const host of ['127.0.0.1', '::1']) {
    if (await answers(port, host)) {
      throw new Error(`Port ${port} is already in use (a stale vite or another program answers on ${host}). Stop it, or pick a free port with SCREENS_PORT=<port>.`)
    }
  }
}
