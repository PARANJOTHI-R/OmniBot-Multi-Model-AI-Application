import express from 'express';
import cors from 'cors';
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors({ origin: 'http://localhost:5173'}));
app.get('/', (req, res) => {
    res.send('OmniBot Backend is running');
});

app.post('/api/chat', async (req, res) => {
    try {
        const { messages } = req.body;
        if (!Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({
                error: "Messages array is required"
            });
        }
        const response = await fetch("http://localhost:11434/api/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: "llama3.2:3b",
                    messages: messages,
                    stream: true


                })
            }
        );
        if(!response.ok) return res.status(404).json({Error:"Incomplete response"});
        let buffer = '';
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('cache-control', 'no-cache');
        res.flushHeaders();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
            const data = await reader.read();
            if (data.done === true) {
                break;
            }
            buffer += decoder.decode(data.value, { stream: true });
            const lines = buffer.split('\n');
            const lastLine = lines.pop();
            buffer = lastLine;
            for (const line of lines) {
                if (line.trim() === '') continue;
                const msg = JSON.parse(line);
                if (msg.message?.content) {
                    res.write(msg.message.content);
                }
                if (msg.done === true) {
                    res.end();
                    return;
                }
            }
        }
        buffer += decoder.decode();
        if (buffer.trim() !== '') {
            const msg = JSON.parse(buffer);
            if (msg.message?.content) {
                res.write(msg.message.content);
            }
        }
        res.end();

    } catch (error) {
        console.error("Chat Error:", error);
        if (!res.headersSent) {
            res.status(500).json({ error: "Internal Server Error" });
        } else {
            res.end();
        }
    }
});
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
