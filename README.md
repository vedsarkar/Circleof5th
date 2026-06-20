# Circle of Fifths — Interactive Music Theory Wheel

A highly interactive, fully responsive **Circle of Fifths** built with React 19 + TypeScript + SVG.
Click any chord on the wheel and it smoothly spins to the top ("home base") while a fixed,
color-coded harmonic container instantly re-maps the diatonic chords around it. A "Show Extended
Chords" toggle reveals the 7th / jazz extension options (maj7, m7, m7♭5, …) curved inside each
active block.

**Live demo:** https://vedsarkar.github.io/Circleof5th/

## Run it

```bash
cd circle-of-fifths
npm install
npm run dev      # opens http://localhost:3033
```

Other scripts:

```bash
npm run build    # type-check (tsc -b) + production bundle into dist/
npm run preview  # serve the production build
npm run typecheck
```

## How it works

The whole effect hinges on **separating what moves from what stays still**:

| Layer | Rotates? | Responsibility |
| ----- | -------- | -------------- |
| Static color zones | No | The green / blue / peach / yellow / pink wedges are painted once and pinned to the physical **11, 12, 1 o'clock** positions (plus the pink `vii°` under 12 o'clock). |
| Rotating labels + hit areas | Yes | Every chord label (and an invisible full-wedge click target) lives in one `<g>` that rotates via CSS `transform`. |
| Static center hub | No | Shows the current key. |

### Geometry

- `viewBox="0 0 600 600"`, center `(300, 300)`.
- Three rings, each split into **12 equal 30° wedges** drawn as annular sectors.
- A point at radius `r`, `deg` clockwise from 12 o'clock is
  `x = 300 + r·sin(deg)`, `y = 300 − r·cos(deg)`.

### Rotation state

Two pieces of state drive everything:

```ts
const [rootIndex, setRootIndex] = useState(0); // which chord is "home"
const [rotation, setRotation]   = useState(0); // continuous degrees, never clipped
```

Clicking chord `i` finds its current clock position and rotates by the **shortest path** to 12 o'clock:

```ts
const screenPos   = ((i - rootIndex) % 12 + 12) % 12;        // 0..11 from top
const deltaSlices = screenPos <= 6 ? -screenPos : 12 - screenPos;
setRotation(prev => prev + deltaSlices * 30);                // accumulate, no reset
setRootIndex(i);
```

Because `rotation` is **accumulated** rather than reset to a 0–360 range, the wheel never snaps
backwards — you can keep clicking forever and every move is a clean ≤180° turn. A CSS
`transition: transform 0.5s ease-in-out` (with `transform-box: view-box` so it pivots about the
true center) makes the spin feel mechanical and premium.

### Color mapping

Label text color is chosen from each chord's **current** clock position, so as a label spins into a
colored zone it darkens; spinning out, it fades to muted gray. The three highlighted wedges plus the
pink center are exactly the seven diatonic chords of the home key (I, ii, iii, IV, V, vi, vii°), shown
as live chips below the wheel.

## Files

```
circle-of-fifths/
├─ index.html
├─ vite.config.ts
├─ src/
│  ├─ main.tsx            # React entry
│  ├─ App.tsx             # page chrome (title, layout)
│  ├─ CircleOfFifths.tsx  # the component — drop-in, self-contained
│  └─ styles.css          # global reset + page background
└─ ...tsconfig / package
```

`CircleOfFifths.tsx` is self-contained (all styling is scoped inline / in a single injected
`<style>` block), so you can copy it into any React app without extra CSS or Tailwind config.
