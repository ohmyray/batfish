const path = require('path');

module.exports = () => {
  return {
    siteBasePath: 'spa',
    spa: true,
    stylesheets: [path.join(__dirname, 'src/style.css')],
    webpack: {
      static: {
        stubComponents: [path.join(__dirname, 'src/app.js')]
      }
    },
    staticHtmlInlineDeferCss: false
  };
};
