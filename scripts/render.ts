import { renderProjectToMp4 } from './render-core';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return undefined;
}

async function main() {
  const slug = parseArg('--project') ?? process.argv[2] ?? 'sample-launch-film';
  const presetRaw = parseArg('--preset');
  const preset = presetRaw === 'draft' || presetRaw === 'high' || presetRaw === 'balanced' ? presetRaw : undefined;
  const fpsRaw = parseArg('--fps');
  const fpsOverride = fpsRaw ? Number(fpsRaw) : undefined;

  console.log(`\nStandard Pro Video Studio — Rendering "${slug}"\n`);

  let lastPercent = -1;
  try {
    const result = await renderProjectToMp4({
      slug,
      preset,
      fpsOverride: Number.isFinite(fpsOverride) ? fpsOverride : undefined,
      onProgress: (ev) => {
        if (ev.phase === 'rendering') {
          if (ev.percent !== lastPercent && (ev.percent % 5 === 0 || ev.percent >= 90)) {
            lastPercent = ev.percent;
            const barLen = 24;
            const filled = Math.round((ev.percent / 100) * barLen);
            const bar = '█'.repeat(filled) + '░'.repeat(Math.max(0, barLen - filled));
            console.log(`[${bar}] ${String(ev.percent).padStart(3)}%  ${ev.message} (ETA ${ev.etaSeconds}s)`);
          }
        } else {
          console.log(`• ${ev.message}`);
        }
      },
    });

    console.log('\nRender verified and saved:');
    console.log(`  File:     output/${result.outputFile}`);
    console.log(`  Latest:   output/${result.latestFile}`);
    console.log(`  Duration: ${result.durationSeconds.toFixed(2)}s (${result.totalFrames} frames)`);
    console.log(`  Size:     ${(result.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB\n`);
  } catch (err) {
    console.error('\nRender failed:', err instanceof Error ? err.message : String(err));
    console.error('Tip: Run "npm run studio:check" to diagnose FFmpeg or project file issues.\n');
    process.exit(1);
  }
}

main();
