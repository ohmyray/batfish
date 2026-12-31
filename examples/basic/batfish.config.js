const path = require('path');

module.exports = () => {
  return {
    origin: 'https://www.batfish-basic.com',
    styles: [
      'https://api.mapbox.com/mapbox-assembly/v0.17.0/assembly.css',
      path.join(__dirname, './src/style.css')
    ],
    markdown: {
      wrapper: path.join(__dirname, './src/components/markdown-wrapper.js')
    }
  };
};
