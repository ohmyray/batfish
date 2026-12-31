const path = require('path');

module.exports = () => {
  return {
    vue: { islands: true },
    styles: [path.join(__dirname, 'src/style.css')]
  };
};
