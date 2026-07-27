const fetch = require('node-fetch');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ reply: 'Method not allowed.' });
  }

  const userMessage = req.body?.message?.trim();
  if (!userMessage) {
    return res.status(400).json({ reply: 'Tolong tulis pesan terlebih dahulu.' });
  }

  const openAiKey = process.env.OPENAI_API_KEY;
  if (!openAiKey) {
    console.error('Missing OPENAI_API_KEY in environment.');
    return res.status(500).json({ reply: 'Server belum dikonfigurasi dengan API key.' });
  }

  const baseUrl = process.env.BASE_URL || process.env.base_url || 'https://api.openai.com/v1';

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'Kamu adalah asisten AI yang sopan, jelas, dan selalu memberikan jawaban akurat.'
          },
          {
            role: 'user',
            content: userMessage
          }
        ],
        max_tokens: 300,
        temperature: 0.7
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('OpenAI API error:', response.status, data);
      return res.status(response.status).json({ reply: data.error?.message || 'Terjadi kesalahan dari API eksternal.' });
    }

    const reply = data.choices?.[0]?.message?.content?.trim() || 'Maaf, saya tidak bisa merespon saat ini.';
    return res.status(200).json({ reply });
  } catch (error) {
    console.error('Error API ChatGPT:', error);
    return res.status(500).json({ reply: 'Terjadi kesalahan pada server. Coba lagi nanti.' });
  }
};
