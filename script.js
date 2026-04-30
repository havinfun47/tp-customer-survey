(function () {
  "use strict";

  const form = document.getElementById("survey");
  const errorEl = document.getElementById("form-error");
  const thanksEl = document.getElementById("thanks");
  const submitBtn = form.querySelector(".submit-btn");
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const config = window.TOOTHPOD_SURVEY_CONFIG || {};
  const endpoint = (config.endpoint || "").trim();

  // Question definitions — used for validation, ordering, and labels in the
  // outgoing payload (so the sheet columns are predictable).
  const QUESTIONS = [
    { name: "role", label: "Which best describes you?", required: true, hasOther: true, otherKey: "role_other" },
    { name: "usage_context", label: "How are you primarily using Toothpod?", required: true },
    { name: "discovery", label: "How did you first hear about Toothpod?", required: true, hasOther: true, otherKey: "discovery_other" },
    { name: "satisfaction", label: "How satisfied are you with Toothpod so far?", required: true },
    { name: "main_reason", label: "What is the main reason you're using Toothpod?", required: true, hasOther: true, otherKey: "main_reason_other" },
    { name: "valuable_feature", label: "What do you consider the most valuable feature of Toothpod?", required: true, hasOther: true, otherKey: "valuable_feature_other" },
    { name: "impact", label: "Toothpod's impact on oral health", required: true },
    { name: "frequency", label: "How often are/did you use Toothpod?", required: true },
    { name: "downside", label: "Biggest downside or challenge", required: false, kind: "text" },
    { name: "repurchase", label: "Repurchase intent", required: true },
  ];

  // Show / hide the "Other" text input as needed and clear it when not chosen.
  form.addEventListener("change", function (e) {
    const t = e.target;
    if (t && t.matches('input[type="radio"]')) {
      const fs = t.closest("fieldset");
      if (fs) fs.classList.remove("invalid");

      // For each "Other" input in the same group, clear it if the radio for
      // it is no longer the chosen value.
      const groupName = t.name;
      const groupInputs = form.querySelectorAll(`input[name="${CSS.escape(groupName)}"]`);
      groupInputs.forEach(function (inp) {
        if (inp.value === "__other__" && !inp.checked) {
          const targetName = inp.getAttribute("data-other-target");
          if (targetName) {
            const otherInput = form.querySelector(`input[name="${CSS.escape(targetName)}"]`);
            if (otherInput) otherInput.value = "";
          }
        }
      });

      // If the user just picked "Other", focus the text input for convenience.
      if (t.value === "__other__" && t.checked) {
        const targetName = t.getAttribute("data-other-target");
        if (targetName) {
          const otherInput = form.querySelector(`input[name="${CSS.escape(targetName)}"]`);
          if (otherInput) setTimeout(() => otherInput.focus(), 0);
        }
      }
    }
  });

  function getValue(q) {
    if (q.kind === "text") {
      const el = form.querySelector(`[name="${CSS.escape(q.name)}"]`);
      return (el && el.value ? el.value.trim() : "");
    }
    const checked = form.querySelector(`input[name="${CSS.escape(q.name)}"]:checked`);
    if (!checked) return "";
    if (checked.value === "__other__") {
      const otherEl = form.querySelector(`input[name="${CSS.escape(q.otherKey)}"]`);
      const otherVal = otherEl && otherEl.value ? otherEl.value.trim() : "";
      return otherVal ? `Other: ${otherVal}` : "Other";
    }
    return checked.value;
  }

  function validate() {
    let firstInvalid = null;
    let ok = true;
    for (const q of QUESTIONS) {
      const fs = form.querySelector(`fieldset[data-q="${q.name}"]`);
      if (fs) fs.classList.remove("invalid");
      if (!q.required) continue;
      const v = getValue(q);
      // For "Other" without text, require something
      const checked = form.querySelector(`input[name="${CSS.escape(q.name)}"]:checked`);
      if (!v || (checked && checked.value === "__other__" && v === "Other")) {
        ok = false;
        if (fs) fs.classList.add("invalid");
        if (!firstInvalid) firstInvalid = fs;
      }
    }
    if (!ok && firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    return ok;
  }

  function buildPayload() {
    const answers = {};
    for (const q of QUESTIONS) answers[q.name] = getValue(q);
    return {
      submittedAt: new Date().toISOString(),
      answers: answers,
      // also send labels so the backend can keep header text consistent
      schema: QUESTIONS.map((q) => ({ name: q.name, label: q.label })),
      meta: {
        userAgent: navigator.userAgent,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
        page: location.href,
      },
    };
  }

  async function submitToEndpoint(payload) {
    // Apps Script Web Apps require a simple POST to avoid the CORS preflight,
    // which Apps Script doesn't fully support. We send a text/plain body
    // containing JSON — Apps Script reads it via e.postData.contents.
    const res = await fetch(endpoint, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`Server responded ${res.status}`);
    let json = null;
    try {
      json = await res.json();
    } catch (_) {
      // Apps Script may return text — that's fine
    }
    if (json && json.ok === false) {
      throw new Error(json.error || "Submission failed");
    }
    return json;
  }

  function showThanks() {
    form.hidden = true;
    thanksEl.hidden = false;
    // Bring the thanks card into view (it sits below the hero) rather than
    // jumping the page to the top, where the hero would hide the message.
    thanksEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    errorEl.textContent = "";
    if (!validate()) {
      errorEl.textContent = "Please answer the highlighted questions.";
      return;
    }

    const payload = buildPayload();

    submitBtn.classList.add("is-loading");
    submitBtn.disabled = true;

    try {
      if (!endpoint) {
        // Preview mode — surface the data so you can verify the wiring.
        // eslint-disable-next-line no-console
        console.info("[Toothpod survey] preview submission:", payload);
        await new Promise((r) => setTimeout(r, 400));
      } else {
        await submitToEndpoint(payload);
      }
      showThanks();
    } catch (err) {
      errorEl.textContent =
        "Sorry — we couldn't submit your feedback. Please try again, or email us if it keeps failing.";
      // eslint-disable-next-line no-console
      console.error("Submission error:", err);
    } finally {
      submitBtn.classList.remove("is-loading");
      submitBtn.disabled = false;
    }
  });
})();
