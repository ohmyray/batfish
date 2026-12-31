const path = require('path');

module.exports = () => {
  return {
    appWrapper: path.join(__dirname, './src/components/application-wrapper.js')
  };
};
