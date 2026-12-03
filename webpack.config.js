const path = require('node:path');

module.exports = {
  entry: './js/calculator.js',
  output: {
    path: path.resolve(__dirname, 'js'),
    filename: 'bundle.js'
  },
  devtool: 'source-map'
};
