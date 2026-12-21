# Tevoren Technologies: plant, service and customer system (working demo)

A UI-only working demo. All data is fictional, lives in the browser (localStorage) and survives refresh. There is no server and no build step.

## Run it

It is plain HTML, CSS and JavaScript, so any static file server works. From this folder:

    npx serve .            # then open the address it prints (usually http://localhost:3000)
    # or
    python -m http.server 8080    # then open http://localhost:8080

Opening `index.html` directly also works, but a local server is more reliable.
An internet connection is needed for the fonts and icons (they load from a CDN).

Pick a person on the first screen to enter as that role. The role switch is in the bottom-left of the office screens, and **Reset demo data** is in the same menu.

## Test it

    npm install --no-save playwright
    npx playwright install chromium
    node tests/smoke.mjs

This opens every screen as every role on desktop and phone, and fails on script errors, broken text, sideways scrolling or any 24-hour time on screen.

## Deploy

Pushing to `main` runs the checks and publishes the folder to GitHub Pages (`.github/workflows/deploy.yml`). Any static host works too: upload `index.html`, `css/` and `js/`.
