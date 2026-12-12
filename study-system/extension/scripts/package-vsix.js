'use strict';
// Builds dist/study-companion.vsix without network tools: a VSIX is a ZIP with a manifest, a content-type
// list and the extension files under extension/. Usage: node scripts/package-vsix.js [output]
const fs = require('node:fs');
const path = require('node:path');
const { zipFiles } = require('../lib/zip');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const xml = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const include = ['package.json', 'extension.js', 'README.md', 'lib', 'media'];
const files = new Map();
files.set('[Content_Types].xml', `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension=".json" ContentType="application/json"/><Default Extension=".js" ContentType="application/javascript"/><Default Extension=".md" ContentType="text/markdown"/><Default Extension=".vsixmanifest" ContentType="text/xml"/></Types>
`);
files.set('extension.vsixmanifest', `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="${xml(pkg.name)}" Version="${xml(pkg.version)}" Publisher="${xml(pkg.publisher)}"/>
    <DisplayName>${xml(pkg.displayName)}</DisplayName>
    <Description xml:space="preserve">${xml(pkg.description)}</Description>
    <Categories>Other</Categories>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="${xml(pkg.engines.vscode)}"/>
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace"/>
    </Properties>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/></Assets>
</PackageManifest>
`);
const add = (rel) => {
  const full = path.join(root, rel);
  if (fs.statSync(full).isDirectory()) for (const name of fs.readdirSync(full).sort()) add(path.join(rel, name));
  else files.set(`extension/${rel.split(path.sep).join('/')}`, fs.readFileSync(full));
};
for (const rel of include) add(rel);
for (const id of ['A', 'B']) {
  const review = JSON.parse(fs.readFileSync(path.join(root, 'media', 'reviews', `${id}.json`), 'utf8'));
  if (review.edits.some((edit) => 'vulnerable' in edit || 'klass' in edit)) throw new Error('Review files must not say which edit is planted');
}
const output = path.resolve(process.argv[2] || path.join(root, 'dist', 'study-companion.vsix'));
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, zipFiles(files));
console.log(`Wrote ${output} (${files.size} entries)`);
