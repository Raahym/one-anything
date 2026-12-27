import { type RouteConfig, index, route } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('about', 'routes/about.tsx'),
  route('note/:id', 'routes/note.tsx'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig
