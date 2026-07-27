// Memuat dotenv untuk membaca file .env
require('dotenv').config();

// Mengimpor express dan fetch
const express = require('express');
const fetch = require('node-fetch');

// Membuat instance express
const app = express();
const PORT = 3000;

// Middleware untuk parsing JSON
app.use(express.json());

// Menyajikan file statis dari folder 'public'
app.use(express.static('public'));

// Route POST untuk /chat
app.post('/chat', async (req, res) => {
  const userMessage = req.body.message?.trim();

  if (!userMessage) {
    return res.json({ reply: 'Tolong tulis pesan terlebih dahulu.' });
  }

  console.log('Pesan dari user:', userMessage);

  try {
    // Mengirim request ke OpenAI API
    const response = await fetch(`${process.env.BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo', // bisa diganti 'gpt-4' jika tersedia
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
        temperature: 0.7 // menjaga jawaban tetap konsisten tapi alami
      })
    });

    const data = await response.json();

    // Ambil jawaban bot
    const reply = data.choices?.[0]?.message?.content?.trim() || 'Maaf, saya tidak bisa merespon saat ini.';

    console.log('Respons dari ChatGPT:', reply);
    res.json({ reply });

  } catch (error) {
    console.error('Error API ChatGPT:', error);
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
