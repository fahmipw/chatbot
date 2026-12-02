const SYSTEM_PROMPT = 'Kamu adalah asisten AI yang sopan, jelas, dan selalu memberikan jawaban akurat.';
// Urutan model yang dicoba. 3.8-flash sering 503 (overload) di free tier,
// jadi ada 2 cadangan; yang lite paling ringan dan jarang penuh.
const MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
const PER_MODEL_TIMEOUT_MS = 5000;
const GLOBAL_BUDGET_MS = 8500; // sisakan waktu untuk Vercel membalas

// Panggil Gemini lewat REST langsung (tanpa SDK): SDK me-retry 503 di dalam
// sehingga timeout habis sebelum model cadangan sempat dicoba. Di sini tiap
// model yang gagal (503/429/timeout) langsung dilewati ke model berikutnya.
async function askGemini(apiKey, userMessage) {
  const startedAt = Date.now();
  let lastErr = null;
  for (const modelName of MODELS) {
    if (Date.now() - startedAt > GLOBAL_BUDGET_MS) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PER_MODEL_TIMEOUT_MS);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
        {
          method: 'POST',
          headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: userMessage }] }],
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            generationConfig: { maxOutputTokens: 300, temperature: 0.7 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        const err = new Error(`Gemini ${modelName} HTTP ${res.status}: ${body.slice(0, 200)}`);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (reply) return reply;
      throw new Error(`Gemini ${modelName} membalas tanpa teks.`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      console.error(`Gemini ${modelName} error:`, err && err.message ? err.message : err);
      // Key ditolak (400/401/403): model lain tidak akan membantu, berhenti.
      if (err && (err.status === 400 || err.status === 401 || err.status === 403)) throw err;
      continue; // 404/429/503/timeout/network -> coba model berikutnya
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
