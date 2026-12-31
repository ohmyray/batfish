module.exports = () => {
  return {
    origin: 'https://www.batfish-basic.com',
    webpack: {
      loaders: [
        {
          test: /\.html$/,
          /* simulates a process where an html file is transformed and then saved to assets folder */
          use: [
            'file-loader?name=[name]-demo.[ext]',
            'extract-loader',
            {
              loader: 'html-loader',
              options: {
                minimize: true
              }
            }
          ]
        }
      ]
    },
    pages: {
      ignore: ['example/*.html']
    },
    sitemap: {
      ignoreFile: 'ignore.js'
    }
  };
};
