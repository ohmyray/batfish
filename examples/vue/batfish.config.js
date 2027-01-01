const path = require('path');

module.exports = () => {
  return {
    framework: 'vue',
    styles: [path.join(__dirname, 'src/style.css')],
    assetsInclude: (defaults) => [...defaults, 'svg'],
    markdown: {
      wrapper: path.join(__dirname, 'src/components/site-layout.vue')
    }
  };
};
