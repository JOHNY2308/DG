# DiscGolf AR Navigator 5.8.0 — Safe Lite and tracking recovery
- AR Lite no longer suppresses navigation targets when an XR session has lost its local position. It displays the last known point as approximate and does not invent physical movement.
- Both targets remain identifiable at long distances and when outside the view. Out-of-view badges show directions, not false floor coordinates. Physical tee pad orientation still follows tee-to-basket bearing. Smart target toggle is respected.
- Approximate local position is explicitly labelled. Confirm a fresh position before correcting real park coordinates.
- Preserve the visible park title in saved rounds and checkpoints.
- For XR8-only tracking, keep the same reference for transient loss, up to 6.5 seconds of continuous rejected poses. If the camera returns farther than the safe neighborhood, accept only bounded plausible motion with a robust overlap of stationary shared landmarks. Never apply a guessed scale or shift to the park. If continuity cannot be established, fall back to Lite with last known location. A genuine coordinate reset still requires a new anchor.
- Retain distances on the map during a temporary XR8 tracking interruption; manual round navigation remains available. Compass DOM refresh capped at 10Hz. Google WebXR motion rules unchanged.
- Version manifest and module query strings updated. All existing park, editor, QR, scanner, publisher and log functions retained.
- Automated checks: synthetic tracking interruption, same/shifted/scaled landmarks, local fallback, long range indicators, main UI and XR controller. Browser tests on emulated 320×550, 390×844, 430×932 with synthetic video, without physical ARCore/ARKit hardware. Physical recovery rates still need field validation.
