module.exports = () => {
  return {
    babel: {
      plugins: [require.resolve('babel-plugin-transform-function-composition')],
      exclude: /\/node_modules\//
    }
  };
};
