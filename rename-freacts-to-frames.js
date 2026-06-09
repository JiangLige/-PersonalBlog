const fs = require('fs');
const path = require('path');

const BASE = path.resolve(__dirname, '..', 'apps', 'frontend');

function renameDir(oldDir, newDir) {
  if (!fs.existsSync(oldDir)) {
    console.log(`Skipping (not found): ${oldDir}`);
    return;
  }

  // Recursively rename all files containing 'freact_' to 'frame_'
  function walkAndRename(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkAndRename(fullPath);
      } else if (entry.isFile() && entry.name.startsWith('freact_')) {
        const newName = 'frame_' + entry.name.slice('freact_'.length);
        const newPath = path.join(dir, newName);
        fs.renameSync(fullPath, newPath);
        console.log(`  ${path.relative(oldDir, fullPath)} → ${path.relative(newDir, newPath)}`);
      } else {
        // Copy non-freact files to new location
        const relative = path.relative(oldDir, fullPath);
        const newPath = path.join(newDir, relative);
        const newParent = path.dirname(newPath);
        if (!fs.existsSync(newParent)) {
          fs.mkdirSync(newParent, { recursive: true });
        }
        fs.copyFileSync(fullPath, newPath);
      }
    }
  }

  // Create new directory
  if (!fs.existsSync(newDir)) {
    fs.mkdirSync(newDir, { recursive: true });
  }

  walkAndRename(oldDir);

  // Remove old directory
  fs.rmSync(oldDir, { recursive: true, force: true });

  console.log(`Done: ${oldDir} → ${newDir}`);
}

// Rename public directory
console.log('\n=== Renaming public/freacts → public/frames ===');
renameDir(
  path.join(BASE, 'public', 'freacts'),
  path.join(BASE, 'public', 'frames')
);

// Rename dist directory
console.log('\n=== Renaming dist/freacts → dist/frames ===');
renameDir(
  path.join(BASE, 'dist', 'freacts'),
  path.join(BASE, 'dist', 'frames')
);

console.log('\n✓ All done!');
