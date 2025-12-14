const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, "public")));
app.use("/dist", express.static(path.join(__dirname, "dist")));
app.use(express.json());
// RROUTES
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/docs", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "docs.html"));
});
app.get("/scrap", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "scrap.html"));
});
// 
app.post('/api/scrape', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ error: 'URL diperlukan' });
    }

    try {
        // 1. Fetch HTML dengan User-Agent palsu agar tidak diblokir langsung
        const { data } = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
            }
        });

        const $ = cheerio.load(data);
        const images = [];

        // 2. Logic Cheerio (Adaptasi dari script JS kamu)
        $('img').each((i, el) => {
            const srcset = $(el).attr('srcset');
            
            if (srcset) {
                // Memecah srcset menjadi array kandidat
                const candidates = srcset
                    .split(',')
                    .map(s => {
                        const parts = s.trim().split(' ');
                        const url = parts[0];
                        // Kadang size tidak ada, default 1x
                        const size = parts[1] ? parseFloat(parts[1]) : 1; 
                        return { url, size };
                    })
                    // Sort dari yang terbesar (logic kamu)
                    .sort((a, b) => b.size - a.size);

                // Ambil URL terbesar
                const bestUrl = candidates[0]?.url;

                // Filter hanya domain pinimg (logic kamu)
                if (bestUrl && bestUrl.includes('i.pinimg.com')) {
                    images.push(bestUrl);
                }
            } else {
                // Fallback jika tidak ada srcset, ambil src biasa
                const src = $(el).attr('src');
                if (src && src.includes('i.pinimg.com')) {
                    images.push(src);
                }
            }
        });

        // 3. Hapus duplikat (Logic kamu: [...new Set(urls)])
        const uniqueImages = [...new Set(images)];

        console.log(`Scraped ${uniqueImages.length} images from ${url}`);
        res.json({ images: uniqueImages });

    } catch (error) {
        console.error('Error scraping:', error.message);
        res.status(500).json({ error: 'Gagal mengambil data dari Pinterest. Pastikan URL benar atau board bersifat publik.' });
    }
});

app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});