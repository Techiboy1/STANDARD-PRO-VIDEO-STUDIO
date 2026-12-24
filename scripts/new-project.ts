import fs from 'node:fs';
import {
  ALLOWED_PROJECT_FILES,
  PROJECTS_DIR,
  TEMPLATES_DIR,
  assertValidSlug,
  ensureStudioDirs,
  resolveSafePath,
} from './project-loader';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return undefined;
}

function main() {
  ensureStudioDirs();
  const rawName = parseArg('--name') ?? process.argv[2];
  const template = parseArg('--template') ?? 'explainer';

  if (!rawName) {
    console.error('Usage: npm run studio:new -- --name my-video --template explainer');
    console.error('Available templates: explainer, vertical-short, storytelling');
    process.exit(1);
  }

  const slug = assertValidSlug(rawName.toLowerCase().trim());
  const safeTemplate = assertValidSlug(template.toLowerCase().trim());
  const srcDir = resolveSafePath(TEMPLATES_DIR, safeTemplate);
  const destDir = resolveSafePath(PROJECTS_DIR, slug);

  if (!fs.existsSync(srcDir)) {
    console.error(`Template "${safeTemplate}" not found in templates/.`);
    process.exit(1);
  }
  if (fs.existsSync(destDir)) {
    console.error(`Project "${slug}" already exists in projects/.`);
    process.exit(1);
  }

  fs.mkdirSync(destDir, { recursive: true });
  for (const file of ALLOWED_PROJECT_FILES) {
    let content = fs.readFileSync(resolveSafePath(srcDir, file), 'utf8');
    if (file === 'project.config.ts') {
      content = content.replace(/id:\s*'[^']+'/, `id: '${slug}'`);
    }
    fs.writeFileSync(resolveSafePath(destDir, file), content, 'utf8');
  }

  console.log(`\nCreated new project: projects/${slug}/ (from template "${safeTemplate}")`);
  console.log(`Next: Render with  npm run studio:render -- --project ${slug}\n`);
}

main();
