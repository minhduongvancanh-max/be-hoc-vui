/// <reference types="vite/client" />

declare module 'virtual:grade-*' {
  const lessons: import('./types').Lesson[];
  export default lessons;
}
