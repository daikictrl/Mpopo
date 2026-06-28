// src/services/testGroq.js
const key = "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";

async function testGroq() {
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const bodyPayload = {
    messages: [
      { role: "system", content: "Tu es un assistant utile." },
      { role: "user", content: "Bonjour, es-tu fonctionnel ? Réponds brièvement." }
    ],
    model: "llama-3.3-70b-versatile"
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify(bodyPayload)
    });

    console.log("Status:", res.status);
    const data = await res.json();
    console.log("Response:", JSON.stringify(data));
  } catch (e) {
    console.error("Fetch error:", e.message);
  }
}

testGroq();
