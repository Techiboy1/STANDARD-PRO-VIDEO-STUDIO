import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { OUTPUT_DIR, ensureStudioDirs, listProjects } from './project-loader';

async function main() {
  console.log('\nStandard Pro Video Studio — Preflight Environment Check\n');
  ensureStudioDirs();

  let hasErrors = false;

  // Node version
  console.log(`✓ Node.js: ${process.version}`);

  // FFmpeg check
  const ffmpeg = spawnSync('ffmpeg', ['-version'], { shell: false, encoding: 'utf8' });
  if (ffmpeg.status === 0) {
    const firstLine = (ffmpeg.stdout || '').split('\n')[0] || 'available';
    console.log(`✓ FFmpeg: ${firstLine}`);
  } else {
    hasErrors = true;
    console.error('✗ FFmpeg: NOT FOUND. Install FFmpeg to export MP4 videos.');
  }

  // FFprobe check
  const ffprobe = spawnSync('ffprobe', ['-version'], { shell: false, encoding: 'utf8' });
  if (ffprobe.status === 0) {
    console.log('✓ FFprobe: available');
  } else {
    hasErrors = true;
    console.error('✗ FFprobe: NOT FOUND.');
  }

  // @napi-rs/canvas check
  try {
    const mod = await import('@napi-rs/canvas');
    const c = mod.createCanvas(16, 16);
    c.getContext('2d').fillRect(0, 0, 16, 16);
    console.log('✓ Canvas Engine (@napi-rs/canvas): ready');
  } catch (err) {
    hasErrors = true;
    console.error('✗ Canvas Engine failed:', err instanceof Error ? err.message : String(err));
  }

  // Output folder writability
  try {
    fs.accessSync(OUTPUT_DIR, fs.constants.W_OK);
    console.log(`✓ Output folder writable: ${OUTPUT_DIR}`);
  } catch {
    hasErrors = true;
    console.error(`✗ Output folder not writable: ${OUTPUT_DIR}`);
  }

  // Validate every project
  const projects = await listProjects();
  console.log(`\nProjects found: ${projects.length}`);
  for (const p of projects) {
    if (p.error) {
      hasErrors = true;
      console.error(`  ✗ ${p.id}: ${p.error}`);
    } else {
      console.log(`  ✓ ${p.id} — "${p.title}" (${p.width}×${p.height}, ${p.fps} fps, ${p.durationSeconds}s, ${p.sceneCount} scenes)`);
    }
  }

  console.log(hasErrors ? '\nResult: Issues found above.\n' : '\nResult: Workspace is healthy and ready to render MP4s.\n');
  if (hasErrors) process.exit(1);
}

main();
