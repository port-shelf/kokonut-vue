import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { prerenderPaths, routes } from './routes'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/docs.css'

export const createApp = ViteSSG(
  App,
  {
    routes,
    base: import.meta.env.BASE_URL,
    scrollBehavior(to, _from, saved) {
      if (saved)
        return saved
      if (to.hash)
        return { el: to.hash, top: 64 }
      return { top: 0 }
    },
  },
)

export function includedRoutes(): string[] {
  return prerenderPaths()
}
