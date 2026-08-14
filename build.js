/* Builds the single-file index.html by inlining styles.css and app.js. */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const head = fs.readFileSync(path.join(dir, 'template-head.html'), 'utf8');
const styles = fs.readFileSync(path.join(dir, 'styles.css'), 'utf8');
const script = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

const html = head
  .replace('/*__STYLES__*/', () => styles)
  .replace('/*__APP_JS__*/', () => script);

fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log(`Built index.html (${(html.length / 1024).toFixed(0)} KB).`);
