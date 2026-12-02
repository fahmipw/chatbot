// Memuat dotenv untuk membaca file .env
require('dotenv').config();

// Mengimpor express dan Gemini SDK
const { GoogleGenerativeAI } = require('@google/generative-ai');
const express = require('express');

// Membuat instance express
const app = express();
const PORT = 3000;

// Middleware untuk parsing JSON
app.use(express.json());

// Menyajikan file statis dari folder 'public'
app.use(express.static('public'));

const SYSTEM_PROMPT = 'Kamu adalah asisten AI yang sopan, jelas, dan selalu memberikan jawaban akurat.';
const PRIMARY_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.6-flash';

// Coba model fallback untuk semua error KECUALI key yang salah: model lain
// tidak akan membantu kalau key-nya sendiri ditolak (400/401/403).
// 404 (model pensiun), 429/503 (overload/rate limit), timeout dan network
// error semuanya layak dicoba ke model fallback.
function shouldTryFallback(err) {
  if (!err) return true;
  if (err.status === 400 || err.status === 401 || err.status === 403) return false;
  const msg = String(err.message || '').toLowerCase();
  if (msg.includes('api key not valid') || msg.includes('api_key_invalid') ||
      msg.includes('api key expired') || msg.includes('permission denied') ||
      msg.includes('unauthenticated')) return false;
  return true;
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
      const result = await model.generateContent(userMessage, { timeout: 6000 });
      const reply = result.response.text().trim();
      return reply || 'Maaf, saya tidak bisa merespon saat ini.';
    } catch (err) {
      lastErr = err;
      console.error(`Gemini ${modelName} error:`, err && err.message ? err.message : err);
      if (shouldTryFallback(err)) continue; // coba model fallback
      throw err;
    }
  }
  throw lastErr || new Error('Gemini tidak merespon.');
}

// Route POST untuk /chat
app.post('/chat', async (req, res) => {
  const userMessage = req.body.message?.trim();

  if (!userMessage) {
    return res.json({ reply: 'Tolong tulis pesan terlebih dahulu.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Missing GEMINI_API_KEY in environment.');
    return res.status(500).json({ reply: 'Server belum dikonfigurasi dengan API key.' });
  }

  console.log('Pesan dari user:', userMessage);

  try {
    const reply = await askGemini(apiKey, userMessage);
    console.log('Respons dari Gemini:', reply);
    res.json({ reply });
  } catch (error) {
    console.error('Error Gemini:', error);
    res.status(500).json({ reply: 'Terjadi kesalahan pada server. Coba lagi nanti.' });
  }
});

// Route GET untuk halaman utama
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

// Menjalankan server
app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
