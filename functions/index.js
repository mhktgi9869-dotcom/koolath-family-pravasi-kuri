const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
admin.initializeApp();
const db = admin.firestore();

const WA_TOKEN = defineSecret("WA_TOKEN");
const WA_PHONE_NUMBER_ID = defineSecret("WA_PHONE_NUMBER_ID");
const WA_TEMPLATE_NAME = defineSecret("WA_TEMPLATE_NAME");
const WA_TEMPLATE_LANGUAGE = defineSecret("WA_TEMPLATE_LANGUAGE");
const fmt = n => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

exports.sendKoolathPaymentReminders = onSchedule({
  schedule: "0 20 * * *",
  timeZone: "Asia/Qatar",
  region: "me-central1",
  secrets: [WA_TOKEN, WA_PHONE_NUMBER_ID, WA_TEMPLATE_NAME, WA_TEMPLATE_LANGUAGE]
}, async () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Qatar", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const d = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const day = Number(d.day);
  if (day < 5 || (day - 5) % 2 !== 0) return;

  const month = `${d.year}-${d.month}`;
  const setting = await db.collection("monthlySettings").doc(month).get();
  if (!setting.exists) return;
  const contribution = Number(setting.data().amount || 0);
  if (contribution <= 0) return;

  const [members, paymentDocs] = await Promise.all([
    db.collection("members").where("active", "==", true).get(),
    db.collection("payments").where("month", "==", month).get()
  ]);
  const paid = new Map();
  paymentDocs.forEach(doc => {
    const p = doc.data();
    paid.set(p.memberId, (paid.get(p.memberId) || 0) + Number(p.amount || 0));
  });

  for (const doc of members.docs) {
    const m = doc.data();
    const expectedDate = (m.expectedPaymentDates || {})[month] || "";
    if (expectedDate) {
      if (expectedDate !== `${month}-${String(day).padStart(2, "0")}`) continue;
    }
    if (!m.whatsappOptIn || !m.contact) continue;
    const phone = String(m.contact).replace(/[^\d+]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) continue;
    const alreadyPaid = paid.get(doc.id) || 0;
    const balance = Math.max(0, contribution - alreadyPaid);
    if (balance <= 0) continue;

    const logRef = db.collection("reminderLogs").doc(`${month}_${doc.id}_${String(day).padStart(2, "0")}`);
    if ((await logRef.get()).exists) continue;

    const payload = {
      messaging_product: "whatsapp", to: phone, type: "template",
      template: {
        name: WA_TEMPLATE_NAME.value(),
        language: { code: WA_TEMPLATE_LANGUAGE.value() || "en" },
        components: [{ type: "body", parameters: [
          { type: "text", text: m.name || "Member" },
          { type: "text", text: month },
          { type: "text", text: fmt(contribution) },
          { type: "text", text: fmt(alreadyPaid) },
          { type: "text", text: fmt(balance) }
        ] }]
      }
    };
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${WA_PHONE_NUMBER_ID.value()}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${WA_TOKEN.value()}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await res.json();
      if (!res.ok) throw new Error(JSON.stringify(result));
      await logRef.create({
        month, memberId: doc.id, memberName: m.name || "", day, phone, balance,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
        whatsappMessageId: result.messages?.[0]?.id || null
      });
    } catch (e) {
      console.error("WhatsApp reminder failed for member", doc.id, e.message);
    }
  }
});
