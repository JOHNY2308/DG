# 3.6.0 — Vertical Lock
- Confirmed/restored floor and target datum no longer follow hit-test samples during walking. Explicit floor scan and position anchor may change the datum.
- Field editor: aim at basket center (1.15 m model reference) or tee ground and use height-by-aim, preserving horizontal distance. Confirm to save height. Existing park elevation offsets are used; no automatic terrain dataset.
- JSON telemetry records surface sample, pitch, floor mode and rendered XYZ for navigation and field editor.
- Browser/ARCore real-device testing remains required. AR Lite unchanged.
