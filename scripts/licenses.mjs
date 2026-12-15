// Writes src/licenses.json: the open-source packages the app ships with (its direct
// dependencies), their versions and licences, for the "open-source licences" screen.
// Run after adding or upgrading a package: npm run licenses
import { readFileSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const licenseOf = (j) => {
  if (typeof j.license === 'string') return j.license;
  if (j.license?.type) return j.license.type;
  if (Array.isArray(j.licenses)) return j.licenses.map((l) => l.type ?? l).join(' OR ');
  return 'See package';
};

const list = Object.keys(pkg.dependencies)
  .sort()
  .map((name) => {
    const j = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'));
    return { name, version: j.version, license: licenseOf(j), url: j.homepage || `https://www.npmjs.com/package/${name}` };
  });

writeFileSync('src/licenses.json', `${JSON.stringify(list, null, 2)}\n`);
console.log(`src/licenses.json: ${list.length} packages`);
