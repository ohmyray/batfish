const path = require('path');

module.exports = () => {
  return {
    base: 'spa',
    spa: true,
    styles: [path.join(__dirname, 'src/style.css')],
    webpack: {
      static: {
        stubComponents: [path.join(__dirname, 'src/app.js')]
      }
    },
    inlineCss: false
  };
};
