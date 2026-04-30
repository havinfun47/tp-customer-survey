/**
 * Toothpod Customer Survey — Google Apps Script backend.
 *
 * Deployment (one time):
 *   1. Create a new Google Sheet that will hold the responses.
 *   2. Extensions → Apps Script → paste this file's contents.
 *   3. Save, then Deploy → New deployment → Type: Web app.
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   4. Copy the Web app URL and paste it into config.js (window.TOOTHPOD_SURVEY_CONFIG.endpoint).
 *   5. Subsequent code changes need a new version: Deploy → Manage deployments → Edit → New version.
 *
 * The script writes to the sheet named SHEET_NAME (created automatically if
 * absent). The first row is a header row. The script is idempotent: if you
 * add a new question to the survey it will be appended as a new column the
 * first time it shows up.
 */

const SHEET_NAME = "Responses";

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const payload = JSON.parse(body);
    const sheet = getOrCreateSheet_();
    appendRow_(sheet, payload);
    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function doGet() {
  // Friendly response if someone opens the Web app URL in the browser.
  return jsonResponse_({ ok: true, message: "Toothpod survey endpoint is live." });
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  return sheet;
}

function appendRow_(sheet, payload) {
  const answers = (payload && payload.answers) || {};
  const schema = (payload && payload.schema) || [];

  // Always include these meta columns at the start.
  const baseHeaders = ["Submitted at", "Timezone", "User agent"];
  const questionHeaders = schema.length
    ? schema.map(function (q) { return q.label || q.name; })
    : Object.keys(answers);
  const questionKeys = schema.length
    ? schema.map(function (q) { return q.name; })
    : Object.keys(answers);

  const desiredHeaders = baseHeaders.concat(questionHeaders);

  // Read the existing header row (if any) and union in any new columns.
  const lastCol = sheet.getLastColumn();
  let existingHeaders = [];
  if (lastCol > 0) {
    existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].filter(function (v) { return v !== ""; });
  }

  if (existingHeaders.length === 0) {
    sheet.getRange(1, 1, 1, desiredHeaders.length).setValues([desiredHeaders]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, desiredHeaders.length)
      .setFontWeight("bold")
      .setBackground("#002340")
      .setFontColor("#ffffff");
    existingHeaders = desiredHeaders.slice();
  } else {
    // Append any missing headers to the end of the header row.
    const missing = desiredHeaders.filter(function (h) { return existingHeaders.indexOf(h) === -1; });
    if (missing.length) {
      sheet.getRange(1, existingHeaders.length + 1, 1, missing.length).setValues([missing]);
      sheet.getRange(1, existingHeaders.length + 1, 1, missing.length)
        .setFontWeight("bold")
        .setBackground("#002340")
        .setFontColor("#ffffff");
      existingHeaders = existingHeaders.concat(missing);
    }
  }

  // Build a row that aligns with whatever the current header row looks like.
  const submittedAt = (payload && payload.submittedAt) ? new Date(payload.submittedAt) : new Date();
  const meta = (payload && payload.meta) || {};

  const row = existingHeaders.map(function (header) {
    if (header === "Submitted at") return submittedAt;
    if (header === "Timezone") return meta.timezone || "";
    if (header === "User agent") return meta.userAgent || "";
    // Find the question key whose label matches this header.
    const idx = questionHeaders.indexOf(header);
    if (idx >= 0) {
      const key = questionKeys[idx];
      return answers[key] != null ? answers[key] : "";
    }
    return "";
  });

  sheet.appendRow(row);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
