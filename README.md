<p align="center">
  <img src="client/public/logo-mark-ink.svg" width="72" alt="Sketchferry logo" />
</p>

<h1 align="center">Sketchferry</h1>

<p align="center">
  Back up your Excalidraw+ scenes to a ZIP and move them to another Excalidraw+ account.<br/>
  Free, open source, no login, nothing stored.<br/>
  <a href="https://sketchferry.sahilmishra.dev/"><b>sketchferry.sahilmishra.dev</b></a>
</p>

<p align="center">
  <img src="media/sketchferry-demo-poster.jpg" alt="Sketchferry product tour" width="800" />
</p>

> Sketchferry is an independent project. It uses the official Excalidraw+ API with your own API key and is **not affiliated with or endorsed by Excalidraw**.

## What it does

**Export**: paste an API key from the account you're leaving, filter (all / private / workspace / public link, by name or collection), pick scenes, and download a ZIP with:

- `scenes/<collection>/<name>.excalidraw`: opens on excalidraw.com or in Excalidraw+
- `manifest.json`: names, collections, private/public flags, pins (used by Import)
- `backup.json` (optional): everything in one file
- `.svg` / `.png` (optional): images of every scene, rendered in your browser

**Import**: drop the ZIP, paste a key from the new account, and Sketchferry:

- recreates collections by name (or puts everything into one collection)
- puts private scenes back into your private collection (with a personal key)
- can turn public links back on (they get new URLs)
- skips scenes that already exist, so running it twice is safe

Comments, version history, team members and old share-link URLs belong to the original account and don't move.

**Good uses:** switching accounts or workspaces, leaving a team, keeping offline backups, taking your data with you when you cancel.

## Privacy

- No accounts, database, analytics or cookies.
- Your API key lives only in the browser tab's memory. Each request sends it to the app's own `/api` route, which forwards it to `api.excalidraw.com` and never stores or logs it.
- ZIPs are built and read entirely in your browser.
- Don't want to trust a hosted copy? Run it locally (below).

## Project layout

```
client/   Next.js app: landing page, the tool, and the /api proxy route (deploy to Vercel)
media/    demo video and poster
```

The proxy route ([`client/src/app/api/[...path]/route.ts`](client/src/app/api/[...path]/route.ts)) exists only because the Excalidraw+ API doesn't allow direct browser calls (CORS). It only forwards `/api/scenes…` and `/api/collections…`, so it can't be used as an open proxy.

## Run locally

Needs Node.js 18.18+ (20+ recommended).

```bash
cd client
npm install
npm run dev
```

Then open http://localhost:3000/app.

### Getting API keys

In Excalidraw+ open **Workspace settings → API keys** and create a key in each account.

- Use a **personal** key to include private scenes. Workspace keys can't see them.
- The key for the new account needs **write** access.

## Credits

- Dock in the landing-page demo: [designs.here](https://designs.here/designs/dock/), used with permission (along with its wallpaper and browser icon in `client/public/demo/`).
- Icons: [Pikaicons](https://pikaicons.com) free set.

## Deploy on Vercel

1. On Vercel, **Add New → Project** and import this repo.
2. Set **Root Directory** to `client`. Leave everything else as detected (Next.js). No environment variables are needed.
3. Deploy.

**Size limit:** Vercel functions accept at most 4.5 MB per request or response. A scene with large pasted images can go over that and fail with a clear message. Run Sketchferry locally to move those scenes, since `npm run dev` has no such limit.

## Demo video

A 52-second launch video is in [`media/sketchferry-demo.mp4`](media/sketchferry-demo.mp4) for sharing (it is not embedded on the site). It is rendered from the same React components as the interactive demo on the landing page:

```bash
cd client
STAGE=1 npx next dev -p 3000        # PowerShell: $env:STAGE='1'; npx next dev -p 3000
cd video && npm install
node record.cjs stills "11,26,37"   # preview frames → video/out/
node record.cjs video 30            # frames → video/out/frames.mp4
python make_audio.py                # original synthesized soundtrack → video/out/audio.wav
```

Then mux with ffmpeg (see [`client/video/README.md`](client/video/README.md)).

## License

[MIT](LICENSE)
