const chatForm = document.getElementById('chat-form');
const userInput = document.getElementById('user-input');
const messages = document.getElementById('messages');

// Tambah pesan ke chat
function addMessage(text, sender) {
    const msg = document.createElement('div');
    msg.classList.add('message', sender);

    // Pisahkan kode block
    const codeRegex = /```(?:\w*)\n([\s\S]*?)```/gm;
    const matches = [...text.matchAll(codeRegex)];

    if (matches.length > 0) {
        let lastIndex = 0;
        matches.forEach(match => {
            const beforeCode = text.substring(lastIndex, match.index);
            if (beforeCode.trim()) addNumberedParagraphs(beforeCode, msg);

            const codeBlock = document.createElement('code');
            codeBlock.textContent = match[1].trim();
            msg.appendChild(codeBlock);

            lastIndex = match.index + match[0].length;
        });

        const afterCode = text.substring(lastIndex);
        if (afterCode.trim()) addNumberedParagraphs(afterCode, msg);

    } else {
        addNumberedParagraphs(text, msg);
    }

    messages.appendChild(msg);
    messages.scrollTop = messages.scrollHeight;
}

// Fungsi bantu memisahkan nomor menjadi baris
function addNumberedParagraphs(text, container) {
    const lines = text.split(/(\d+\.\s)/).filter(line => line.trim() !== '');
    let currentLine = '';
    lines.forEach(line => {
        if (/^\d+\./.test(line)) {
            if (currentLine) {
                const p = document.createElement('p');
                p.textContent = currentLine.trim();
                container.appendChild(p);
            }
            currentLine = line;
        } else {
            currentLine += line;
        }
    });
    if (currentLine) {
        const p = document.createElement('p');
        p.textContent = currentLine.trim();
        container.appendChild(p);
    }
}

// Tampilkan indikator bot sedang mengetik (3 titik), kembalikan elemennya
function showTyping() {
    const typing = document.createElement('div');
    typing.classList.add('message', 'bot', 'typing');
    typing.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
    messages.appendChild(typing);
    messages.scrollTop = messages.scrollHeight;
    return typing;
}

// Fungsi untuk kirim pesan ke server
async function sendMessageToServer(message) {
    try {
        const res = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message })
        });
        const data = await res.json();
        return data.reply;
    } catch (err) {
        console.error(err);
        return 'Terjadi kesalahan, coba lagi.';
    }
}

// Event submit form
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = userInput.value.trim();
    if (!message) return;

    // Tambah pesan user
    addMessage(message, 'user');
    userInput.value = '';

    // Tampilkan indikator mengetik selagi menunggu balasan
    const typingEl = showTyping();
    let reply;
    try {
        reply = await sendMessageToServer(message);
    } finally {
        typingEl.remove();
    }

    // Tambah pesan bot
    addMessage(reply, 'bot');
});
