const path = require('path');
const selectors = require('./lib/selectors');

module.exports = () => {
  return {
    base: '/miscellany',
    origin: 'https://www.your-batfish-site.com',
    appWrapper: path.join(__dirname, './src/components/application-wrapper.js'),
    styles: ['https://api.mapbox.com/mapbox-assembly/v0.17.0/assembly.min.css'],
    markdown: {
      getWrapper: (resource) => {
        if (/\/stories\//.test(resource)) {
          return path.join(__dirname, './src/components/story-wrapper.js');
        }
      }
    },
    data: selectors
  };
};
