# Shoal

**Double-click `Shoal.html` in a recent desktop browser.** For the best first run, use Chrome or Edge with graphics acceleration enabled. Press **F** for full screen.

You can copy or rename that file and take it offline. Everything it needs is inside. There is no installer, server, account or API key. Open the file in the browser itself if a preview pane shows source code or a blank page.

| In the folder containing the file | Launch command |
| --- | --- |
| Windows PowerShell | `Invoke-Item .\Shoal.html` |
| macOS | `open ./Shoal.html` |
| Linux desktop | `xdg-open ./Shoal.html` |

<details>
<summary>After the first launch — where to start</summary>

Hold in the middle of the school for two seconds. Move slowly, then let go. Scroll towards a bright patch to see what it is made of.

Try the arrows at bottom left. Then drop in a photo with a clear foreground. Let the view turn on its own, or take over by dragging with the right mouse button. Use **Save interactive file** to make a copy that someone else can explore offline.

| Action | Mouse or keyboard | Touch |
| --- | --- | --- |
| Scatter | Click or tap Space | Tap |
| Swirl | Hold and drag, or hold Space | Hold and drag |
| Dive | Scroll or press + / − | Pinch |
| Orbit | Right-drag, Shift-drag or Shift + arrow keys | Drag with two fingers |
| Recenter | 0 or double-click | Reset view |
| Browse | Left / right arrows | Arrow buttons |
| Pause or resume | P | Pause / play button |
| Sound | M | Sound button |
| Hide or show the controls | H | Double-tap |
| Full screen | F | Full screen button, if supported |
| Controls | ? | Question mark button |
| Save a PNG | S | Save → Save frame |

Sound starts off. With reduced motion enabled, the scene starts paused. Press play when ready. **Esc** closes the current menu or editor, restores hidden controls, or resets the view.

</details>

<details>
<summary>Making, saving and sharing</summary>

Open **Create** at bottom right.

- **Draw** or press **D**. Undo and redo with the buttons, Ctrl + Z and Ctrl + Shift + Z, or the matching Command shortcuts on macOS. The finished drawing is fitted to the screen.
- **Type** or press **T**. Enter up to 20 characters. Short words work best. Press Enter to finish.
- **Open image** or press **I**. You can also drop or paste a PNG, JPEG, WebP or AVIF. Decoding depends on the browser. A single photograph supplies estimated relative depth, so hidden surfaces cannot be recovered. The result stays interactive in 2D if depth processing is unavailable.
- **Live mirror** asks for permission to use the camera. It follows a person when detected and otherwise shows the full frame. **Freeze** turns the current image into a photograph and stops the camera. Cancelling, leaving the tab or closing the page also stops the stream. Camera access depends on browser permissions and support for local files.

**Keep work you care about before making the next piece.** The arrows include one slot for your most recent creation. Finishing another creation replaces that slot. Closing or reloading the file clears the session.

**Save frame** produces a PNG of the rendered view without controls. **Save interactive file** produces a smaller standalone HTML player for the selected formation. It reopens in an explorable view and omits the editor. The formation and animation phase are saved. A momentary swirl, viewing angle or pause state is not recorded. The player can also save still images.

Processing runs locally. Shoal makes no network requests, records no video and never asks for a microphone. An interactive export carries the selected formation's geometry and colours, so a person, text or image can still be recognizable. The original image file, its metadata, other work and the inference models are excluded. Treat exported files as you would the visible image.

</details>

<details>
<summary>How it works and what to expect on other devices</summary>

The full renderer updates 65,536 fish. Each one has its own position, velocity, heading, tail phase and colour. The GPU deposits weighted velocities and densities into a tiled 3D field, then samples nearby cells to steer the school. WebGL 2 transform feedback moves the results between two sets of buffers without a per-frame readback to JavaScript.

Parametric surfaces define moving targets on the animals. The fish can depart from those targets under pressure, circle the pointer and find their way back. A shader draws the fins, eyes and scales at close range. Web Audio generates water noise and bubbles from the interaction.

Image, camera and drawn inputs pass through a common area sampler. A worker uses ONNX Runtime Web with WebAssembly SIMD to run Depth Anything V2 Small on still images or MediaPipe Selfie Segmentation on camera frames. The models are unpacked only on demand. The animal geometry and movement are procedural.

WebGL 2 is required. The main renderer caps the drawing buffer at about 4.2 million pixels. On recognized software renderers the app uses up to 8,192 fish and a smaller buffer. The number on screen is the actual simulation count. Software rendering can still be slow, especially close up. Touch controls work in compatible browsers. Some phone file viewers block scripts, local camera access or downloads. A desktop browser is the most reliable way to open the file.

</details>

<details>
<summary>Building and testing from source</summary>

The separate source archive includes both model files and a dependency lockfile. Extract it first. From the directory containing `package.json`, use Node.js 24 with npm. The install needs access to the public npm registry unless the packages are already cached.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
```

The build writes `Shoal.html` in that directory. You can run it directly using the commands above.

```sh
npm run check
```

This rebuilds the application, runs the geometry and serialization tests, and exercises the offline file in a disposable headless Chrome profile. Chrome must be installed locally with WebGL 2 available. To test in installed Edge instead, set `$env:SHOAL_BROWSER = 'msedge'` in PowerShell before running the check. The test uses a synthetic camera stream. Run `npm test` for the browser-independent checks alone.

- `src/ocean.js` owns the GPU passes. The corresponding GLSL files contain the motion, field sampling, shading and compositing code.
- `src/animals.js` and `src/whale.js` generate the formations. `src/view.js` handles camera movement and input coordinates.
- `src/imprint.js`, `src/mirror.js`, `src/depth.js` and `src/estimate.js` convert local inputs into formations.
- `src/keepsake.js` packs interactive exports. `build.mjs` embeds the runtime, model weights, player template, fonts and third-party notices.

[Model sources, hashes and licenses](model/README.md) are included. TWGL, ONNX Runtime, Geist and Bricolage Grotesque notices are embedded in the standalone application under `credits`.

</details>
