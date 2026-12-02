const { GoogleGenerativeAI } = require('@google/generative-ai');

const SYSTEM_PROMPT = 'Kamu adalah asisten AI yang sopan, jelas, dan selalu memberikan jawaban akurat.';
const PRIMARY_MODEL = 'gemini-2.0-flash';
const FALLBACK_MODEL = 'gemini-1.5-flash';

function isModelNotFound(err) {
  if (!err) return false;
  if (err.status === 404) return true;
  const msg = String(err.message || '').toLowerCase();
  return msg.includes('not found') || msg.includes('not supported') || msg.includes('does not exist');
}

async function askGemini(apiKey, userMessage) {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastErr = null;
  for (const modelName of [PRIMARY_MODEL, FALLBACK_MODEL]) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: { maxOutputTokens: 300, temperature: 0.7 },
      });
      const result = await model.generateContent(userMessage, { timeout: 8000 });
      const reply = result.response.text().trim();
      return reply || 'Maaf, saya tidak bisa merespon saat ini.';
    } catch (err) {
      lastErr = err;
      console.error(`Gemini ${modelName} error:`, err && err.message ? err.message : err);
      if (isModelNotFound(err)) continue; // coba model fallback
      throw err;
    }
  }
  throw lastErr || new Error('Gemini tidak merespon.');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ reply: 'Method not allowed.' });
  }

  const userMessage = req.body?.message?.trim();
  if (!userMessage) {
    return res.status(400).json({ reply: 'Tolong tulis pesan terlebih dahulu.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY in environment.');
    return res.status(500).json({ reply: 'Server belum dikonfigurasi dengan API key.' });
  }

  try {
    const reply = await askGemini(apiKey, userMessage);
    return res.status(200).json({ reply });
  } catch (error) {
    console.error('Error Gemini:', error);
    return res.status(500).json({ reply: 'Terjadi kesalahan pada server. Coba lagi nanti.' });
  }
};
