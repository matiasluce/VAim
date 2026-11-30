/** Solo se usa para regenerar css/tailwind.css (ver README). */
module.exports = {
  content: ['./index.html', './js/**/*.js'],
  theme: {
    extend: {
      colors: {
        valRed: '#ff4655', valDark: '#0f1923', valGray: '#1f2326',
        valLightGray: '#ece8e1', valCyan: '#00f0ff', valGreen: '#11eb83'
      },
      fontFamily: {
        valHeader: ['Teko', 'sans-serif'],
        valBody: ['Rajdhani', 'sans-serif']
      }
    }
  }
};
