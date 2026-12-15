import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);
const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

app.use(cors({
  origin: process.env.APP_ORIGIN || "*"
}));
app.use(express.json({ limit: "256kb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, app: "PUKI PUKI MAY" });
});

app.post("/chat", async (req, res) => {
  const message = req.body?.message;
  const history = req.body?.history;

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Pesan tidak boleh kosong." });
  }
  if (message.length > 8000) {
    return res.status(413).json({ error: "Pesan terlalu panjang." });
  }
  if (!apiKey || !model) {
    return res.status(503).json({
      error: "Backend belum dikonfigurasi. Atur OPENAI_API_KEY dan OPENAI_MODEL."
    });
  }

  const safeHistory = Array.isArray(history)
    ? history.slice(-12).filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      ).map(item => ({
        role: item.role,
        content: item.content.slice(0, 8000)
      }))
    : [];

  try {
    const client = new OpenAI({ apiKey });
    const result = await client.responses.create({
      model,
      instructions:
        "Namamu PUKI PUKI MAY. Kamu adalah asisten AI yang ramah, " +
        "jelas, aman, dan membantu. Jawab dalam bahasa yang digunakan pengguna.",
      input: [
        ...safeHistory,
        { role: "user", content: message.trim() }
      ]
    });

    return res.json({ reply: result.output_text || "Maaf, belum ada jawaban." });
  } catch (error) {
    console.error("AI request failed:", error?.message || error);
    return res.status(502).json({
      error: "Layanan AI sedang bermasalah. Coba lagi beberapa saat."
    });
  }
});

app.listen(port, () => {
  console.log(`PUKI PUKI MAY backend listening on ${port}`);
});
