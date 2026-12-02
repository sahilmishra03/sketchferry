# Launch video

Rendered frame by frame from `src/components/demo/Stage.tsx` (route `/stage`, only enabled with `STAGE=1`).
Built with the `launch-video` skill's recorder and soundtrack script.

```bash
# in client/
STAGE=1 npx next dev -p 3000

# in client/video/
npm install
node record.cjs stills "11,26,37"      # check frames in out/
node record.cjs poster                  # out/poster.png
node record.cjs video 30                # out/frames.mp4 (silent) + out/sfx.json
python make_audio.py                    # out/audio.wav (needs numpy scipy)

ffmpeg -y -i out/frames.mp4 -i out/audio.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest ../../media/sketchferry-demo.mp4
ffmpeg -y -i out/poster.png -vf scale=2560:-1:flags=lanczos -q:v 2 ../../media/sketchferry-demo-poster.jpg
```

The soundtrack is synthesized in `make_audio.py`, so it has no licensing issues. The intro is tuned so the beat drops on the laptop reveal at 7.85 s.
