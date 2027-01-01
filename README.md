# PulsarLab
An interactive browser-based educational laboratory for pulsar astronomy, radio signal processing and machine learning.

## What you can explore
- Interactive Milky Way atlas with 4,027 catalogue records, pulsar simulations, and telescope images.
- Radio observation and signal analysis, data import, candidate classification and experiment history.
- HTRU2 research lab with 17,898 labeled survey examples, a random forest classifier, and a deep neural network trained locally in a Web Worker.
- Space science simulations including pulsar navigation, binary timing and timing arrays.
- An educational assistant and research experiments. These are learning tools, not a validated discovery pipeline.

## Run locally
No package installation, server-side database, or API key is required. Open a terminal in the repository root and run:
```sh
python -m http.server 8000
```
On Windows, use `py -m http.server 8000` if `python` is not recognized. Open http://localhost:8000. Use HTTP rather than opening index.html directly, since the app fetches local files and uses a worker. Use a modern browser. Intro audio may require a user gesture under browser autoplay rules.

## GitHub Pages
Review THIRD_PARTY_NOTICES.md and third-party terms before making the repository public. Create an empty repository called PulsarLab. From this folder:
```sh
git init
git add .
git commit -m "Initial PulsarLab release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/PulsarLab.git
git push -u origin main
```
Replace YOUR_USERNAME with your GitHub username. Sign in through Git Credential Manager or GitHub CLI if prompted. Never put an access token in source code.
In the repository, open Settings > Pages. Under Build and deployment, select Deploy from a branch, choose main and /(root), then Save. On GitHub Free the repository must be public for Pages. GitHub will display the live URL once deployed; typically https://YOUR_USERNAME.github.io/PulsarLab/. Future commits to main will trigger publishing.

## Smoke test
With Node.js installed, run `node tests/smoke-test.cjs`. This verifies required local assets, JavaScript syntax, data counts and a short actual neural-network training run. It is not a full browser UI test.

## Implementation
HTML, CSS, JavaScript, browser storage and Web Workers. The app is self-contained, apart from links to external references. Training and uploads operate locally in the browser. The neural network uses dense layers, Adam, separate train/validation/test splits, validation checkpoint selection and a logistic-regression baseline. Scores are not confirmation of pulsar discovery. The AI page is a local domain-oriented assistant, not a hosted general-purpose LLM.

## Credits and limitations
See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), the on-screen credits and references. The application uses both observations and illustrative simulations. Catalogue distances are estimates; training metrics are dataset-specific. This repository export contains the static web app, not an observatory backend. 
