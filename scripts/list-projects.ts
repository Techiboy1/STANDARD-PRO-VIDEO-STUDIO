import { listOutputFiles, listProjects } from './project-loader';

async function main() {
  const projects = await listProjects();
  const outputs = listOutputFiles();

  console.log('\nStandard Pro Video Studio — Projects\n');
  for (const p of projects) {
    const status = p.error ? `ERROR: ${p.error}` : `${p.width}×${p.height} · ${p.fps} fps · ${p.durationSeconds}s · ${p.sceneCount} scenes`;
    console.log(`• ${p.id}  —  ${p.title}`);
    console.log(`  ${status}`);
  }

  console.log('\nExported MP4 Files (/output/)\n');
  if (outputs.length === 0) {
    console.log('  (none yet — run npm run studio:render)');
  } else {
    for (const o of outputs) {
      console.log(`• ${o.filename}  (${(o.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
    }
  }
  console.log('');
}

main();
