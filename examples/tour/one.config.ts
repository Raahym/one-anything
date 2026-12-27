import type { OneProjectOptions } from 'one'

export default {
  app: { name: 'Tour', scheme: 'tour', icon: './icon.png' },
  web: { defaultRenderMode: 'ssg' },
  native: { app: { ios: { bundleId: 'dev.oneanything.tour' } } },
} satisfies OneProjectOptions
