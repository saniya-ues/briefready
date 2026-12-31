# BriefReady
Live site: https://briefready-lac-delta.vercel.app

Repository: https://github.com/saniya-ues/briefready

Paste a client's project request. See what is Confirmed, Unclear and Missing, copy the questions, and edit the brief.

Team saniyaues23 (solo): Saniya, B.Tech AIML II Year, Trinity College of Engineering & Technology.

## Run it
Needs Node 20 or newer. No packages to install for the tests.

    npm test                      # logic tests
    cp .env.example .env.local    # add your Gemini key
    npm run dev                   # Vercel CLI; opens a local server

Without a key the app still works in "basic review" mode.

## Deploy
Import the repository in Vercel (framework preset: Other, no build command). Add the environment variable `GEMINI_API_KEY`. `GEMINI_MODEL` is optional. Redeploy after changing variables.

## Files
- `index.html`, `styles.css`, `app.js`: the page
- `core.js`: quote check, vague words, gaps, questions, reply merge, edit guard
- `api/analyze.js`: serverless call to Gemini
- `tests/core.test.js`: tests

Full product notes are in `DOCS.md`.

## AI assistance
The code and documentation were prepared with substantial help from Claude (Anthropic). The product uses Google Gemini. Fonts: Bricolage Grotesque and Source Sans 3 (Google Fonts). No other libraries or templates.
