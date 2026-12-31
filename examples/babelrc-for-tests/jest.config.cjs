module.exports = {
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        plugins: [
          require.resolve(
            '../../node_modules/@babel/plugin-transform-modules-commonjs'
          )
        ]
      }
    ]
  }
};
