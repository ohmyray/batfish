module.exports = () => {
  return {
    pages: {
      copy: ['static/**/*.md', 'static/not-page.js'],
      ignore: ['**/*.txt', '*.xyz']
    }
  };
};
