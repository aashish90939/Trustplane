import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f8fb',
        ink: '#0f1724',
        muted: '#6b7280',
        line: 'rgba(15,23,36,0.06)',
        primary: '#1f2a63',
        accent: '#00b3a6'
      },
      boxShadow: {
        soft: '0 22px 70px rgba(68, 64, 60, 0.10)'
      }
    }
  },
  plugins: []
};

export default config;
