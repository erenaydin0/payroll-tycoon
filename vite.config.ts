import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** React, React DOM and the scheduler: a third of the startup code, changed only by a dependency bump. */
const REACT = /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/

/** Every module the entry reaches through static imports (React excluded); filled when the module graph is complete. */
const startup = new Set<string>()
function startupModules(): Plugin {
  return {
    name: 'startup-modules',
    apply: 'build',
    buildEnd() {
      startup.clear()
      const queue = [...this.getModuleIds()].filter((id) => this.getModuleInfo(id)?.isEntry)
      while (queue.length) {
        const id = queue.pop()!
        if (startup.has(id) || REACT.test(id)) continue
        startup.add(id)
        queue.push(...(this.getModuleInfo(id)?.importedIds ?? []))
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), startupModules()],
  build: {
    rolldownOptions: {
      output: {
        // Startup is three files that index.html loads in parallel (entry + modulepreload): the app's main chunk, React, and
        // Rolldown's tiny runtime. React in its own chunk keeps the main chunk a measure of the app's own code (`npm run size`)
        // and survives app updates in the cache. A group with React alone would make Rolldown stop merging the modules the
        // entry shares with lazy chunks into the entry (about twenty small startup files); the `index` group keeps exactly
        // the entry's static closure together, so nothing a lazy screen alone uses moves into it.
        codeSplitting: {
          groups: [
            { name: 'react', test: REACT, priority: 2 },
            { name: 'index', test: (id: string) => startup.has(id), priority: 1 },
          ],
        },
      },
    },
  },
})
