const { transform } = require('@babel/standalone');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const root = join(__dirname, '..');
const runtime = ['react', 'react-dom'].map(name => {
  const directory = dirname(require.resolve(name + '/package.json'));
  const license = readFileSync(join(directory, 'LICENSE'), 'utf8');
  const code = readFileSync(join(directory, 'umd', name + '.production.min.js'), 'utf8');
  return '/*! ' + license + ' */\n' + code;
});

// The application scripts share their components, routing and tracking functions.
const sources = ['quiz-observation.js', 'quiz-shared.js', 'quiz-screens.js', 'quiz-sales.js', 'quiz-app.js'];
const source = sources.map(name => readFileSync(join(root, name), 'utf8')).join('\n');
const app = transform(source, {
  filename: 'quiz.jsx',
  presets: [['react', { runtime: 'classic' }]],
  minified: true,
  comments: false,
}).code;
const client = runtime.join('\n;\n') + '\n;(() => {' + app + '})();\n';

if (process.argv[2]) {
  mkdirSync(dirname(process.argv[2]), { recursive: true });
  writeFileSync(process.argv[2], client, 'utf8');
} else {
  process.stdout.write(client);
}
