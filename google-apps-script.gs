/**
 * Tech Mathura — website enquiries → Google Sheets
 * -----------------------------------------------------
 * Paste this whole file into Extensions ▸ Apps Script of your Google Sheet,
 * then Deploy ▸ New deployment ▸ Web app (Execute as: Me, Who has access: Anyone).
 * Copy the Web app URL into FORM_ENDPOINT at the top of script.js.
 * Full steps are in README.md (Deployment).
 */

const SHEET_NAME   = 'Enquiries';                  // tab name (created automatically)
const NOTIFY_EMAIL = 'mathuraoneglobal@gmail.com'; // gets an email for every enquiry; set to '' to turn off
const AUTO_REPLY   = true;                         // thank-you email to the visitor when they give an email address
const REPLY_FROM   = 'Tech Mathura';               // sender name on that email

// New columns are added at the END, so rows saved before this update stay lined up.
// Status is for you: type New / Replied / Quote sent / Won / Lost as each lead moves on.
const HEADERS = ['Submitted at', 'Form', 'Project', 'Budget', 'Name', 'Phone', 'Email',
                 'Company', 'Message', 'Consent', 'Page', 'Page URL',
                 'Source', 'Referrer', 'Landing page', 'UTM', 'Status'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);                            // avoid two enquiries writing the same row
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return reply_({ ok: true });     // spam bot filled the hidden field: ignore

    const sheet = getSheet_();
    const row = [
      p.submittedAt || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      p.form, p.project, p.budget, p.name, p.phone, p.email, p.company, p.message, p.consent, p.page, p.pageUrl,
      p.source, p.referrer, p.landing, p.utm, 'New'
    ].map(clean_);
    sheet.appendRow(row);

    if (AUTO_REPLY && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email || '')) {
      try { autoReply_(p); } catch (mailErr) { /* the enquiry is already saved; never fail the form over this */ }
    }

    if (NOTIFY_EMAIL) {
      const body = HEADERS.map((h, i) => h + ': ' + (row[i] || '-')).join('\n');
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: 'New enquiry: ' + (p.project || 'Website') + ' · ' + (p.name || 'Unknown'),
        body: body + '\n\nOpen the sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
        replyTo: p.email || NOTIFY_EMAIL
      });
    }
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Visiting the URL in a browser shows this — handy to check the deployment works.
function doGet() {
  return ContentService.createTextOutput('Tech Mathura enquiry endpoint is running.');
}

// Run once from the editor (▶ Run) to create the sheet and check permissions.
function setup() {
  getSheet_();
  Logger.log('Sheet ready: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, HEADERS.length, 160);
    sheet.setColumnWidth(9, 360);
  } else if (sheet.getLastColumn() < HEADERS.length) {
    // sheet made by the old script: add the new column titles to row 1
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#1E3A8A').setFontColor('#EEF2FC');
  return sheet;
}

// Short, plain thank-you email so the visitor knows the enquiry arrived and what happens next.
function autoReply_(p) {
  const first = String(p.name || '').trim().split(/\s+/)[0] || 'there';
  const what = p.project ? ' about your ' + String(p.project).toLowerCase() : '';
  MailApp.sendEmail({
    to: p.email,
    name: REPLY_FROM,
    replyTo: 'tech@mathuraone.com',
    subject: 'We received your enquiry, ' + first,
    body: 'Hi ' + first + ',\n\n' +
      'Thank you for contacting Tech Mathura' + what + '. Your enquiry has reached us, and we will reply within one working day.\n\n' +
      'If it is urgent, message us on WhatsApp: https://wa.me/917871655111\n\n' +
      'Tech Mathura\nA Mathura One Global company · Tiruchirappalli, India\nhttps://tech.mathuraone.com'
  });
}

// Keep text as text (phone numbers keep their digits) and block spreadsheet-formula injection.
function clean_(v) {
  v = (v === undefined || v === null) ? '' : String(v).trim().slice(0, 2000);
  return /^[=+\-@]/.test(v) || /^\d{6,}$/.test(v) ? "'" + v : v;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
