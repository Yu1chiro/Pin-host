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
    if (!url) return res.status(400).json({ error: 'URL diperlukan' });

    try {
        const { data } = await axios.get(url, {
            headers: {
                // Menambahkan Referer agar Pinterest mengira kita datang dari halaman utama
                'Referer': 'https://www.pinterest.com/',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
            },
            // Jika kamu punya proxy, masukkan di sini:
            // proxy: { host: '127.0.0.1', port: 8080 } 
        });

        const $ = cheerio.load(data);
        let images = [];

        // 1. Target Selector Visual (Hanya yang muncul di atas)
        $('[data-grid-item="true"] img').each((i, el) => {
            const srcset = $(el).attr('srcset');
            const src = $(el).attr('src');
            let targetUrl = srcset ? srcset.split(',').map(s => s.trim().split(' ')[0])[0] : src;

            if (targetUrl && targetUrl.includes('i.pinimg.com')) {
                // Paksa ke 736x sesuai permintaanmu
                images.push(targetUrl.replace(/\/(?:236x|474x|originals|[0-9]+x)\//, '/736x/'));
            }
        });

        // 2. DEEP SCAN (Mengambil gambar yang belum dirender/lazy-load dari JSON)
        // Kita cari semua string yang polanya mirip URL i.pinimg.com
        const deepRegex = /https:\/\/i\.pinimg\.com\/[^\s"']+/g;
        const allMatches = data.match(deepRegex) || [];
        
        allMatches.forEach(match => {
            // Bersihkan URL dari backslash JSON ( \/ )
            let cleanUrl = match.replace(/\\/g, '');
            
            // Filter agar hanya mengambil link Pin, bukan icon atau user avatar
            if (cleanUrl.includes('/736x/') || cleanUrl.includes('/474x/') || cleanUrl.includes('/236x/') || cleanUrl.includes('/originals/')) {
                const finalUrl = cleanUrl.replace(/\/(?:236x|474x|originals|[0-9]+x)\//, '/736x/');
                if (finalUrl.match(/\.(jpg|jpeg|png|webp)$/i)) {
                    images.push(finalUrl);
                }
            }
        });

        // 3. Hapus Duplikat & Filter Hasil Akhir
        const uniqueImages = [...new Set(images)];

        console.log(`[Target: 736x] Total Berhasil Fetch: ${uniqueImages.length} images.`);
        res.json({ images: uniqueImages });

    } catch (error) {
        console.error('Error:', error.message);
        res.status(500).json({ error: 'Terdeteksi blokir atau URL salah. Coba gunakan Proxy.' });
    }
});

app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});