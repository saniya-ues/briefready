# BriefReady: final product document
Team saniyaues23 (solo): Saniya, B.Tech AIML II Year, Trinity College of Engineering & Technology.

Live site: https://briefready-lac-delta.vercel.app

Repository: https://github.com/saniya-ues/briefready

## The problem
Freelancers and small teams get short, incomplete requests. Guessing the gaps leads to rework. BriefReady shows what the client said, what is vague and what is absent, before work starts.

## Features
- Paste one request; original shown beside the review
- Confirmed, Unclear and Missing labels, with the client's phrase for the first two
- Proof lock: a point is Confirmed only if code finds its quote in the request
- Vague word flags and a ten-item gap checklist (website projects)
- Up to seven ordered questions, with copy
- Editable brief and checklist; copy, download, print or save as PDF
- Edit guard: lines you type are labelled as not confirmed by the client
- Reply merge: paste the client's answer and see what changed
- Edit, add and remove points; undo; draft saved in the browser; clear my data
- Three sample requests, dark mode, phone layout, help, privacy note, 404 page
- Basic review when the AI is unavailable

## Architecture and implementation
Static HTML, CSS and JavaScript modules, plus one Vercel serverless function.

1. The browser hides emails and phone numbers and sends the text to `/api/analyze`.
2. The function validates length, limits repeated calls and asks Gemini for points with quotes (JSON). A second model is tried if the first fails.
3. `core.js` searches the original text for each quote, ignoring case, spacing and curly quotes, and matching whole words only. No match means not Confirmed.
4. Confirmed points display the client's own words, not the model's wording.
5. Vague word rules and the gap checklist add Unclear and Missing items.

The API key stays on the server. User text is inserted as plain text, never as HTML.

## Changes from the Round 1 proposal
- Plain JavaScript with no build step, instead of React, Vite, TypeScript and Tailwind. There are fewer parts to break and anyone can run it.
- Hand-written output checks instead of Zod; Node's built-in test runner instead of Vitest.
- One general website checklist, instead of a checklist chosen by project type.
- Added: samples, download, print, dark mode, undo.

## Testing
- 10 automated tests (`npm test`): invented quote rejected, whole-word matching, vague words, gaps, question limit, reply merge, vague reply ignored, edit labels, contact masking, nonsense input, ASAP as a deadline. All passed.
- Headless browser check at phone width: empty input, sample, repeated review, reply merge, undo, reload. No script errors or sideways scrolling. This ran without the AI service.
- The live Gemini path and the deployed site: see "Checks after deployment".

## Checks after deployment
Done by Saniya on the live site, on a laptop and a phone, on 31 December 2026. All passed.

- Bakery sample reviewed with the Gemini step: 4 confirmed, 2 unclear, 5 missing.
- Clicking a quote highlighted it in the original request.
- A pasted reply with a date updated the deadline, and Undo reversed it.
- A line typed into the brief was labelled as added by me.
- An empty request showed a message asking for text.
- Dark mode and Download brief worked.
- The live link worked on a phone.

## Not done and known limits
- The planned 20-request accuracy set and the five-person user study were not carried out, so no accuracy figure is claimed.
- A real quote can still be interpreted wrongly; review each point.
- Basic review uses word rules and is much weaker than the AI review.
- Rules and checklist are English only and aimed at websites.
- Reply merge needs a clear sentence; "yes" alone updates nothing.
- The request limit is best-effort and resets when the function restarts.

## Roadmap
1. Build the 20-request test set and measure missed gaps, so changes can be judged by numbers.
2. Test with five freelancers and fix what they stumble on.
3. Checklists for app and design work, since website questions do not fit them.
