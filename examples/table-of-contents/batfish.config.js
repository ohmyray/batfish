const path = require('path');

module.exports = () => {
  return {
    markdown: {
      wrapper: path.join(__dirname, './src/components/markdown-wrapper.js')
    }
  };
};
