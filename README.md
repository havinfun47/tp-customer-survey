# Toothpod Customer Survey

A static, brand-styled customer feedback survey for **Toothpod** that submits
responses to a **Google Sheet** via a Google Apps Script Web App.

- 10 questions matching the existing Toothpod customer feedback form
- Toothpod branding (Inter, navy `#002340`, teal `#2FDBE4`, mint accents)
- Mobile-first responsive layout
- No build step — pure HTML / CSS / JS
- All responses land in a Google Sheet you control

---

## Repo layout

```
.
├── index.html          # Survey markup
├── styles.css          # Toothpod-branded styling
├── script.js           # Form handling + submission
├── config.js           # Where you paste your Apps Script Web App URL
├── apps-script/
│   └── Code.gs         # Google Apps Script backend (paste into Apps Script editor)
└── README.md
```

---

## 1. Set up the Google Sheet + Apps Script backend

1. Create a new Google Sheet — name it whatever you like (e.g. *Toothpod Customer Feedback*).
2. In the sheet, go to **Extensions → Apps Script**. Delete the placeholder
   `Code.gs` and paste the contents of [`apps-script/Code.gs`](apps-script/Code.gs).
3. Click **Save**, give the project a name (e.g. *Toothpod Survey*).
4. Click **Deploy → New deployment**:
   - **Type**: Web app
   - **Description**: *Toothpod survey endpoint*
   - **Execute as**: Me
   - **Who has access**: Anyone
5. Click **Deploy** and authorize when prompted.
6. Copy the **Web app URL** (looks like `https://script.google.com/macros/s/AKfy.../exec`).

> Whenever you change `Code.gs` later, use **Deploy → Manage deployments → Edit
> (pencil) → Version: New version → Deploy**, otherwise the old code keeps running.

The script will:

- Auto-create a sheet tab named **Responses** the first time a submission comes in.
- Write a styled header row (navy background, white bold text).
- Append one row per submission, with timestamp, timezone, user-agent, and one
  column per survey question.
- Auto-extend with new columns if you add questions later.

---

## 2. Wire the frontend to your endpoint

Open [`config.js`](config.js) and paste the Web app URL between the quotes:

```js
window.TOOTHPOD_SURVEY_CONFIG = {
  endpoint: "https://script.google.com/macros/s/PASTE_YOUR_ID/exec",
};
```

If you leave it blank, the survey runs in **preview mode** — submissions are
logged to the browser console instead of being sent anywhere. Useful for
local development.

---

## 3. Run it locally

It's a static site. The simplest way:

```bash
# from the repo root
python3 -m http.server 8000
# then open http://localhost:8000
```

Or any other static server (`npx serve`, VS Code Live Server, etc.).

---

## 4. Deploy

Any static host works — pick whichever is easiest:

- **GitHub Pages**: Settings → Pages → deploy from `main` / root.
- **Netlify**: drag-and-drop the folder, or connect the repo.
- **Vercel**: import the repo as a static project.
- **Cloudflare Pages**: connect the repo, leave build command blank.

No build step or environment variables are required — `config.js` is committed
with your endpoint URL.

> Heads up: the Apps Script Web app URL is effectively a public submission
> endpoint. That's fine for a feedback form, but treat the URL as semi-public
> (anyone with it can post to your sheet). If that becomes a problem, add a
> shared secret check in `Code.gs` and have `script.js` send it.

---

## 5. The questions

The survey mirrors the existing Toothpod feedback Google Form:

1. Which best describes you? *(role)*
2. How are you primarily using Toothpod?
3. How did you first hear about Toothpod?
4. How satisfied are you with Toothpod so far?
5. What is the main reason you're using Toothpod?
6. What do you consider the most valuable feature of Toothpod?
7. Toothpod's impact on oral health.
8. How often are/did you use Toothpod?
9. Biggest downside or challenge. *(free text — optional)*
10. Repurchase intent.

Required questions are validated client-side. Picking **Other** on any
question reveals a text input; leaving that blank counts as unanswered.
