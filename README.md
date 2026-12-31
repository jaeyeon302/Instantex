# Instantex

A static, client-side LaTeX equation editor. MathJax 3.2.2 is bundled locally under `assets/vendor`; its Apache 2.0 license is included there. Korean text uses the locally bundled Nanum Barun Gothic webfont without requiring installation; other text uses Arial or system fallbacks. If the font fails to load, system fonts are used.

The unchanged regular WOFF is provided by NAVER: [official webfont CSS](https://hangeul.pstatic.net/hangeul_static/css/nanum-barun-gothic.css) and [font information](https://hangeul.naver.com/font). Its [SIL Open Font License 1.1 and NAVER copyright notice](assets/vendor/NANUM-OFL.txt) are bundled; [NAVER's license notice](https://help.naver.com/service/30016/contents/18088?lang=ko&osType=PC) identifies NanumBarunGothic as a reserved font name. The original WOFF is approximately 1.64 MB, downloaded when Korean glyphs are needed and then subject to normal browser caching. Bold Korean is synthesized from the regular face.

## Run and test

Serve the repository over HTTP, for example `python -m http.server 8000`, and open `http://localhost:8000/`. The clipboard requires a secure context (HTTPS or localhost) and browser permission. For development, run `npm ci`, `npx playwright install chromium`, `npm test`, and `npm run test:browser`. Browser tests serve the parent folder and exercise the `/Instantex/` subpath.

GitHub Pages/Jekyll can publish the repository as-is. Asset URLs are relative, including under a project base path. No server-side rendering is required. The app does not send equation text to a service; language and format settings are stored locally where available.

SVG clipboard support varies by browser and operating system. Unsupported SVG copying falls back to PNG when possible; if copying fails, use Download. A browser may reject the fallback after a failed SVG write because it requires a new user gesture. Native browser/OS/app compatibility should be verified on target devices.

PNG images are rasterized at 600 dpi for a 12 pt mathematical em. Downloaded PNG files include density metadata (23,622 pixels per metre). Clipboard transfers may discard that metadata: in Windows Chrome and Edge tests, the pixel dimensions survived but the PNG density metadata did not. Applications may therefore choose a different physical size on paste. The image is limited to 16 million pixels; very large equations may fail to export.
