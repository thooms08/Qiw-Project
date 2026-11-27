/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        // Merah - brand
        brand: {
          DEFAULT: '#E5322D',
          hover: '#C9231F',
          light: '#FEF2F2',
          soft: '#FDE3E3',
        },
        danger: '#A11B18',
        
        // Biru - fungsional
        link: {
          DEFAULT: '#1F5FD6',
          hover: '#184CB0',
          dark: '#123A87',
          light: '#EFF5FF',
          soft: '#DCE8FD',
        },
        
        // Kuning - aksen
        accent: {
          DEFAULT: '#FFC629',
          muted: '#F2B000',
          light: '#FFFBEA',
          soft: '#FFF3C2',
          dark: '#6B4E00',
        },
        
        // Netral
        ink: {
          900: '#1A1A1A',
          700: '#3D3D3D',
          500: '#6B6B6B',
          300: '#BDBDBD',
        },
        line: '#E8E6E3',
        surface: '#F7F6F4',
        canvas: '#FFFFFF',
        
        // Status
        success: '#16A34A',
      },
      borderRadius: {
        'btn': '8px',
        'sheet': '16px',
      },
      boxShadow: {
        'float': '0 4px 16px rgb(0 0 0 / 0.08)',
      },
    },
  },
  plugins: [],
}
