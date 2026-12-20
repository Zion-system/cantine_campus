/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#004550',
        'on-primary': '#FFFFFF',
        'primary-container': '#135E6B',
        'on-primary-container': '#E6FAFF',
        secondary: '#B02D21',
        'on-secondary': '#FFFFFF',
        'secondary-container': '#FFEDEA',
        'on-secondary-container': '#690001',
        tertiary: '#735C00',
        'on-tertiary': '#FFFFFF',
        'tertiary-container': '#FFEFCC',
        'on-tertiary-container': '#3C2F00',
        error: '#BA1A1A',
        'on-error': '#FFFFFF',
        'error-container': '#FFDAD6',
        'on-error-container': '#690005',
        success: '#14533C',
        'on-success': '#FFFFFF',
        'success-container': '#D7F3E4',
        'on-success-container': '#002115',
        warning: '#854D0E',
        'on-warning': '#FFFFFF',
        'warning-container': '#FEF3C7',
        'on-warning-container': '#422006',
        info: '#004550',
        'on-info': '#FFFFFF',
        'info-container': '#D5F7FF',
        'on-info-container': '#001F25',
        background: '#F8F9FA',
        'on-background': '#191C1D',
        surface: '#F8F9FA',
        'surface-dim': '#D9DADB',
        'surface-bright': '#FFFFFF',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F3F4F5',
        'surface-container': '#EDEEEF',
        'surface-container-high': '#E1E3E4',
        'on-surface': '#191C1D',
        'on-surface-variant': '#3F484B',
        outline: '#576062',
        'outline-variant': '#BFC8CB',
        'inverse-surface': '#2E3132',
        'inverse-on-surface': '#F0F1F2'
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        full: '9999px'
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        'page-mobile': '16px',
        'page-desktop': '32px'
      },
      fontFamily: {
        display: ['"Radio Canada Big"', 'sans-serif'],
        headline: ['"Radio Canada Big"', 'sans-serif'],
        title: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', 'sans-serif'],
        label: ['"Plus Jakarta Sans"', 'sans-serif'],
        mono: ['"Red Hat Mono"', 'monospace']
      },
      fontSize: {
        'display-lg': ['40px', { lineHeight: '46px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-lg-mobile': ['28px', { lineHeight: '34px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '38px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-md': ['24px', { lineHeight: '30px', letterSpacing: '-0.15px', fontWeight: '600' }],
        'headline-sm': ['20px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '600' }],
        'title-lg': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '21px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['15px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '18px', letterSpacing: '0.15px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
        'mono-lg': ['18px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'mono-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }]
      },
      boxShadow: {
        card: '0 4px 16px rgba(27, 28, 26, 0.06)'
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '220ms',
        'surface-exit': '150ms'
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)'
      }
    }
  },
  plugins: []
};
