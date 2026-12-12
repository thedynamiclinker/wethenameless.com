# The Book of We website

The `site/` tree is the public source for the two We hostnames and the native
GitHub Pages site. The Root operator's `get-root websites` command produces an
exact Pages artifact with source provenance. Use that artifact for Pages.

Run `python3 cloudflare-build.py <pages-artifact> <new-staging-directory>` to
package the same release for Cloudflare. Pass `--com-account` and
`--org-account` to pin the two Cloudflare accounts. The builder preserves the
artifact's original public paths and splits the oversized legacy video into
content-addressed static files. The Worker serves the original video URL and
byte ranges.

The staging directory contains separate route-free configs for .com and .org.
Upload a new version of the existing .com Worker and keep its current route.
The .org binding config adds the exact apex after the route-free deployment and
the DNS preflight. The manifest records the source commit, file hashes, and
original media hash for both deployments.

Run `node --test test/worker.test.mjs` to check the Worker behavior locally.
