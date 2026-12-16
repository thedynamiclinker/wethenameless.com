# We the Nameless website

The `site/` tree is the public source for [wethenameless.com](https://wethenameless.com/).
This fork of [the-book-of-we.org](https://github.com/thedynamiclinker/the-book-of-we.org)
has its own checkout and Cloudflare Worker.

From this checkout, with Root’s `get` command on your path, test the Worker
and package the committed site for Cloudflare.

```sh
node --test test/worker.test.mjs
work=$(mktemp -d)
get websites --site thedynamiclinker/wethenameless.com --output "$work/export"
python3 cloudflare-build.py "$work/export" "$work/release"
```

The export records the source commit in `root-source.json`. The builder
splits the oversized legacy video into content-addressed files and records
their hashes and the original video hash in `release/manifest.json`. The
Worker serves the original video URL and supports byte ranges.

Upload a new version of `wethenameless-site` and keep its existing route.
To pin the Cloudflare account, pass `--com-account ACCOUNT_ID` to the builder.

```sh
npx wrangler versions upload --config "$work/release/wrangler.com.jsonc"
```

Use the version ID from the upload to send traffic to the new version.

```sh
npx wrangler versions deploy VERSION_ID@100 --config "$work/release/wrangler.com.jsonc"
```
