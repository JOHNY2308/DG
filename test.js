# DiscGolf AR 1.5 preview
Deploy all files to GitHub Pages root. HTTPS required. Demo with camera is independent of course data. Real rounds require verified coordinates. Configure repository secret METRIX_URL_TEMPLATE with the actual authorized Metrix course API URL, including {id} placeholder, then run Sync layouts. The endpoint and response schema have not been verified against live Metrix. No real coordinates are bundled. Map is a schematic plot, not a basemap. AR uses Canvas, not WebXR. Physical sensors and browser integration not tested for this version. No OB/Mando, route editor or arbitrary course search yet.

## 1.6
Bundled actual Metrix 42807 response. No key required for navigation. 40885 remains unavailable until synced. Physical device testing pending.

## 1.8
AR Pro — отдельное локальное демо WebXR Hit Test + local-floor + DOM overlay, Three.js загружается с CDN. Требуется HTTPS, совместимый Chrome/Android/ARCore и интернет. Площадка 1,5 × 3 м фиксируется в локальной системе координат после подтверждения горизонтальной поверхности. GPS-навигация и OSM остаются в AR Lite. Реальный WebXR сеанс на телефоне не проверен.
