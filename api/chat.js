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

  try {
    const response = await fetch(`${process.env.BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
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
    const reply = data.choices?.[0]?.message?.content?.trim() || 'Maaf, saya tidak bisa merespon saat ini.';

    return res.status(200).json({ reply });
  } catch (error) {
    console.error('Error API ChatGPT:', error);
    return res.status(500).json({ reply: 'Terjadi kesalahan pada server. Coba lagi nanti.' });
  }
};
