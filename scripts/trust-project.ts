import { approveProjectDigest, assertValidSlug, bundleDigest, compileProjectCode } from './project-loader';
const slug = assertValidSlug(process.argv[2] ?? '');
const digest = bundleDigest(await compileProjectCode(slug));
if (process.argv[3] === '--approve' && process.argv[4] === digest) {
  await approveProjectDigest(slug, digest);
  console.log('Approved exact project digest:', slug, digest);
} else {
  console.log('Review all three project files before approving executable code. Untrusted code may access this PC.');
  console.log('SHA-256:', digest);
  console.log('After review only: npm run studio:trust --', slug, '--approve', digest);
}
