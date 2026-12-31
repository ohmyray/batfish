const path = require('path');

module.exports = () => {
  return {
    markdownOptions: {
      wrapper: path.join(__dirname, './src/components/markdown-wrapper.js')
    }
  };
};
