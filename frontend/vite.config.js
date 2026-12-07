import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const BACKEND = 'http://localhost:8081';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // NOTE: a proxy key has to start with "/". Vite matches it against the
      // request path, and "/api/videos" does not start with "api", so the
      // key without the slash never matched and the video list 404ed.
      '/api': BACKEND,
      '/thumbnail': BACKEND,
      '/sample': BACKEND,
      '/process': BACKEND,
      '/results': BACKEND,

      // Same path as the page route /preview/:filename: only proxy the fetch()
      // calls, and let page navigations fall through to the app.
      '/preview': {
        target: BACKEND,
        bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : undefined),
      },

      // CAREFUL: the backend also serves the source videos statically at
      // /videos/**, but /videos is ALSO our Video Chooser route. A plain
      // '/videos' entry would forward the page itself to the backend, which
      // answers 404 because no such file exists.
      //
      // Keys starting with ^ are treated as regular expressions, so this
      // forwards /videos/testclip.mp4 (a file) while leaving /videos (the
      // page) to React Router.
      '^/videos/.+': BACKEND,
    },
  },
});
