/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Used by the completed-set row highlight (bg-emerald-500/12)
      opacity: { 12: '0.12' },
    },
  },
  plugins: [],
};
