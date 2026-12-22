# Time Dilation Lab

An interactive, dependency-free special-relativity calculator. Pick a speed and a duration, and the page shows the Lorentz factor, the time elapsed on Earth versus on board the ship, the age gap between twins, length contraction and the distance covered — all illustrated with live clocks, a γ-vs-speed chart and an animated light clock.

## Features

- **Time dilation calculator** — enter speed as `% of c`, `km/s` or `km/h`, and a duration in seconds, minutes, hours, days, months (30 d) or Julian years. Choose whether the duration is measured on board or on Earth.
- **Preset scenarios** — 80% of c, a cosmic-ray muon at 99.5% of c, six months on the ISS and one day for a GPS satellite.
- **Live twin clocks** — play the trip and watch the traveling twin's clock run slower; see the accumulated age gap.
- **Visual explanations** — animated light clock, γ vs speed chart with a marker for the current speed, muon-lifetime diagram, ISS and GPS orbit diagram.
- **Journey planner** — travel to the Moon, Mars, Proxima Centauri, Sirius, the galactic centre or a custom distance in light-years, and compare Earth-frame and ship-frame trip times.
- **Shareable state** — the current inputs are kept in the URL query string (`v`, `uv`, `t`, `ut`, `mode`), so copying the link restores the calculation. Section anchors (`#journey`, `#learn`, etc.) keep working.
- **Light and dark themes** - a switch in the header toggles between a plain light theme and a dark theme. The choice is saved in `localStorage`; on first visit the site follows the system colour scheme.
- **Accessible and respectful of motion** - labeled controls, `aria-live` results, keyboard support, an accessible theme switch and `prefers-reduced-motion` support.

## Running

There is no build step. Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Physics

- Lorentz factor: γ = 1 ÷ √(1 − β²), where β = v ÷ c.
- Time dilation: Δt = γ × Δt₀, with Δt₀ the proper time measured on board and Δt the time measured on Earth.
- Length contraction: L = L₀ ÷ γ.
- Constants: c = 299,792,458 m/s; a Julian year is 31,557,600 s; a light-year is c × one Julian year.

The calculator uses full double precision, with the stable identity γ − 1 = β² ÷ (√(1 − β²) × (1 + √(1 − β²))) for everyday speeds. Gravitational time dilation and acceleration effects are outside its scope. Nothing is sent anywhere; all calculations run in the browser.

## Files

- `index.html` — page structure and copy
- `assets/styles.css` - light/dark theme tokens, layout and diagram styling
- `assets/app.js` — calculations, URL state, animations and event wiring

## Licence

MIT — see `LICENSE`.
