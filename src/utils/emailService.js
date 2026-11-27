// src/utils/emailService.js
// Envoi des e-mails par l'API HTTPS de Brevo (le SMTP sortant est bloqué sur Render gratuit).
// Variables d'environnement requises :
//   BREVO_API_KEY : clé API Brevo
//   EMAIL_FROM    : ex. "Yomankash <adresse-validee-dans-brevo@exemple.com>"

const axios = require('axios');

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

// Accepte "Nom <adresse@exemple.com>" ou simplement "adresse@exemple.com"
const parseSender = (from) => {
  const raw = (from || '').trim();
  const m = raw.match(/^(.*)<(.+)>$/);
  if (m) {
    return { name: m[1].trim().replace(/^"|"$/g, '') || 'Yomankash', email: m[2].trim() };
  }
  return { name: 'Yomankash', email: raw };
};

const sendOtpEmail = async (email, otp) => {
  const apiKey = process.env.BREVO_API_KEY;
  const sender = parseSender(process.env.EMAIL_FROM);

  if (!apiKey) {
    console.error('[Email] BREVO_API_KEY manquante dans les variables d\'environnement');
    throw new Error('Erreur lors de l\'envoi de l\'e-mail d\'authentification.');
  }
  if (!sender.email) {
    console.error('[Email] EMAIL_FROM manquante ou invalide');
    throw new Error('Erreur lors de l\'envoi de l\'e-mail d\'authentification.');
  }

  const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
        <h2 style="color: #4CAF50; text-align: center;">Vérification Yomankash</h2>
        <p>Bonjour,</p>
        <p>Vous avez demandé un code de vérification pour votre compte Yomankash.</p>
        <div style="background-color: #f9f9f9; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #333; border-radius: 5px; margin: 20px 0;">
          ${otp}
        </div>
        <p>Ce code est valable pendant <strong>10 minutes</strong> et ne peut être utilisé qu'une seule fois.</p>
        <p>Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail en toute sécurité.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 12px; color: #888; text-align: center;">
          Ceci est un message automatique, merci de ne pas y répondre.
        </p>
      </div>
    `;

  const payload = {
    sender,
    to: [{ email }],
    subject: 'Votre code de vérification Yomankash',
    textContent: `Votre code OTP est : ${otp}. Il est valable pendant 10 minutes.`,
    htmlContent,
  };

  try {
    const res = await axios.post(BREVO_URL, payload, {
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      timeout: 15000,
    });
    console.log(`[Email] OTP envoyé. MessageId: ${res.data?.messageId || 'n/a'}`);
    return res.data;
  } catch (error) {
    // On n'affiche ni la clé API, ni le code OTP, ni l'adresse complète du destinataire.
    const status = error.response?.status;
    const detail = error.response?.data?.message || error.code || error.message;
    console.error(`[Email] ERREUR Brevo (HTTP ${status || 'n/a'}) : ${detail}`);
    throw new Error('Erreur lors de l\'envoi de l\'e-mail d\'authentification.');
  }
};

module.exports = { sendOtpEmail };