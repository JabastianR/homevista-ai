export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        wine: {50:'#fbf1f1',100:'#f5dddd',300:'#d79494',500:'#8f2929',600:'#6f1f1f',700:'#5f1d1d',900:'#341111'},
        ink: '#111827', muted: '#52627a', ivory: '#faf8f5', line: '#dbe3ef'
      },
      fontFamily: { serif: ['Georgia','Cambria','serif'], sans: ['Inter','ui-sans-serif','system-ui'] },
      boxShadow: { soft: '0 24px 70px rgba(17,24,39,.08)' }
    }
  }, plugins: []
}
