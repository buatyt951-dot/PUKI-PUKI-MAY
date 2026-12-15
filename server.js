import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT || 3000);

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

app.use(cors({
  origin: process.env.APP_ORIGIN || "*"
}));

app.use(express.json({ limit: "256kb" }));

// Melayani file statis (CSS, JS, gambar) dari folder public dan root
app.use(express.static(path.join(__dirname, "public")));
app.use(express.static(__dirname));

// Route halaman utama
app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"), (err) => {
    if (err) {
      res.sendFile(path.join(__dirname, "public", "index.html"), (err2) => {
        if (err2) {
          res.status(200).send("<h1>PUKI PUKI MAY aktif</h1><p>Backend berjalan normal.</p>");
        }
      });
    }
  });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, app: "PUKI PUKI MAY" });
});

app.post("/chat", async (req, res) => {
  const message = req.body?.message;
  const history = req.body?.history;

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({
      error: "Pesan tidak boleh kosong."
    });
  }

  if (message.length > 8000) {
    return res.status(413).json({
      error: "Pesan terlalu panjang."
    });
  }

  if (!apiKey) {
    return res.status(503).json({
      error: "Backend belum dikonfigurasi. Atur GEMINI_API_KEY."
    });
  }

  const safeHistory = Array.isArray(history)
    ? history.slice(-12)
        .filter(item =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        )
        .map(item => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: [{ text: item.content.slice(0, 8000) }]
        }))
    : [];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text:
                "Namamu PUKI PUKI MAY. Kamu adalah asisten AI yang ramah, " +
                "jelas, aman, dan membantu. Jawab dalam bahasa yang digunakan pengguna."
            }]
          },
          contents: [
            ...safeHistory,
            {
              role: "user",
              parts: [{ text: message.trim() }]
            }
          ],
          generationConfig: {
            maxOutputTokens: 1024
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", result?.error?.message || response.status);
      return res.status(502).json({
        error: "Layanan AI sedang bermasalah. Coba lagi nanti."
      });
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    return res.json({
      reply: reply || "Maaf, belum ada jawaban."
    });

  } catch (error) {
    console.error("AI request failed:", error?.message || error);

    return res.status(502).json({
      error: "Tidak dapat menghubungi layanan AI."
    });
  }
});

// Jalankan listen hanya saat local development (bukan di Vercel)
if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`PUKI PUKI MAY backend listening on ${port}`);
  });
}

// Wajib untuk Vercel Serverless Function
export default app;


  
