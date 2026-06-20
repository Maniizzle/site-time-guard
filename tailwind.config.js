/** @type {import('tailwindcss').Config} */
export default {
  // Tailwind purges any class it can't find by scanning these files at build time.
  // If you add files or build classes dynamically, list them here or they vanish.
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
