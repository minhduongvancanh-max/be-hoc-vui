import { defineConfig, type Plugin } from 'vite';
import { allLessons } from './src/data/curriculum';

// The offline curriculum validator reads the complete bank. Browsers load one grade at a time.
function gradeBanks(): Plugin {
  return {
    name: 'grade-banks',
    enforce: 'pre',
    resolveId(id) {
      if (/^virtual:grade-[1-5]$/.test(id)) return '\0' + id;
    },
    load(id) {
      if (id.startsWith('\0virtual:grade-')) {
        const grade = Number(id.slice(-1));
        return 'export default ' + JSON.stringify(allLessons.filter(lesson => lesson.grade === grade));
      }
    },
    transform(_source, id) {
      if (id.endsWith('/src/data/curriculum.ts')) return "export * from './browserCurriculum'";
    },
  };
}
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [gradeBanks(), react(), tailwindcss()],
  build: {
    manifest: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'react-vendor', test: /node_modules\/(react|react-dom|scheduler)\// }],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
