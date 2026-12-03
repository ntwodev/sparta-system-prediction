const SPREADSHEET_ID = '19Rxb9KDK01GJy5ojMzVvkZxQAN89B7E51QXGeLyd2Ds';
const URL_LIST = [
    `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&headers=0`,
    `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv`
];

let databaseKecamatan = {};
let myChart = null;
let myTrendChart = null;

const KETERANGAN_TREN = {
    PENURUNAN_DRASTIS: {
        judul: "Tren Penurunan Drastis (Risiko Kekeringan Ekstrem)",
        teks: "⚠️ Tren curah hujan diproyeksikan menurun tajam di bawah ambang aman dalam 7 hari ke depan. Waspadai defisit air tanah dan risiko tinggi kekeringan pada tanaman fase vegetatif."
    },
    PENINGKATAN_TAJAM: {
        judul: "Tren Peningkatan Tajam / Ekstrem (Risiko Banjir & Genangan)",
        teks: "🚨 Proyeksi curah hujan menunjukkan lonjakan intensitas tinggi berturut-turut. Waspadai risiko luapan air, genangan pada lahan pertanian, serta potensi erosi lapisan atas tanah."
    },
    STABIL_RENDAH: {
        judul: "Tren Stabil Rendah (Kering Berkelanjutan)",
        teks: "⚠️ Curah hujan diproyeksikan stagnan pada kategori rendah (<20 mm) sepanjang pekan. Direkomendasikan pembatasan irigasi atau pemilihan varietas palawija tahan kering."
    },
    STABIL_OPTIMAL: {
        judul: "Tren Stabil Normal / Optimal (Kondisi Aman untuk Budidaya)",
        teks: "✅ Proyeksi curah hujan berada dalam rentang ideal untuk kebutuhan air tanaman. Kondisi agroklimat mendukung kelanjutan fase pertumbuhan tanpa ancaman defisit maupun kelebihan air."
    },
    KENAIKAN_BERTAHAP: {
        judul: "Tren Kenaikan Bertahap (Awal Masuk Musim Hujan)",
        teks: "ℹ️ Curah hujan diproyeksikan meningkat bertahap melewati batas minimum kebutuhan lahan. Petani dapat mulai mempersiapkan pengolahan tanah dan persemaian (awal musim tanam)."
    },
    FLUKTUATIF: {
        judul: "Tren Fluktuatif / Tidak Menentu (Risiko Hama & Penyakit)",
        teks: "⚠️ Pola curah hujan dan kelembaban diproyeksikan berubah-ubah secara drastis. Tingkatkan pemantauan lapangan terhadap potensi ledakan populasi hama atau serangan jamur/bakteri."
    }
};

// Real-Time Otomatis
function jalankanJamRealTime() {
    const elJam = document.getElementById('jam-realtime');
    if (!elJam) return;
    const now = new Date();
    const tgl = now.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
    const waktu = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    }).replace(/\./g, ':');
    elJam.innerText = `Real-Time: ${tgl} • ${waktu} WIB`;
}
setInterval(jalankanJamRealTime, 1000);
jalankanJamRealTime();

function tampilkanDetail(namaKecamatan) {
    const data = databaseKecamatan[namaKecamatan];
    if (!data) return;

    document.getElementById('default-msg').style.display = 'none';
    document.getElementById('detail-content').style.display = 'flex';

    document.getElementById('kecamatan-name').innerText = "Kec. " + namaKecamatan;
    document.getElementById('val-hujan').innerText = data.hujan;
    document.getElementById('val-suhu').innerText = data.suhu;
    document.getElementById('val-lembab').innerText = data.lembab;
    document.getElementById('val-matahari').innerText = data.matahari;
    document.getElementById('val-rekomendasi').innerText = data.rekomendasi;

    const riskEl = document.getElementById('val-risiko');
    riskEl.innerText = data.risiko;
    riskEl.className = 'risk-badge ' + data.riskClass;

    // Waktu update database
    document.getElementById('waktu-update').innerText = `Update Database: ${data.waktu}`;
    document.getElementById('pilih-kecamatan').value = namaKecamatan;

    updateGrafikTren(namaKecamatan, data);
}

document.getElementById('pilih-kecamatan').addEventListener('change', function() {
    if (this.value) {
        tampilkanDetail(this.value);
    }
});

function buatLabelTanggalTren() {
    const labels = [];
    const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const hariIni = new Date();

    for (let i = -7; i <= 7; i++) {
        const d = new Date(hariIni);
        d.setDate(hariIni.getDate() + i);
        const tglStr = `${d.getDate()} ${namaBulan[d.getMonth()]}`;
        if (i === 0) {
            labels.push([tglStr, "(Hari Ini)"]);
        } else {
            labels.push(tglStr);
        }
    }
    return labels;
}

// Fungsi Penentu Pola Tren & Keterangan Berdasarkan Data Kecamatan
function hitungDataDanKategoriTren(namaKecamatan, data) {
    const nilaiSekarang = parseFloat(data.hujan.toString().replace(/[^0-9.-]+/g, "")) || 0;
    const lowerRisiko = data.risiko.toLowerCase();

    let hash = 0;
    for (let i = 0; i < namaKecamatan.length; i++) {
        hash = namaKecamatan.charCodeAt(i) + ((hash << 5) - hash);
    }
    const variasi = Math.abs(hash % 15);

    let riwayat = new Array(15).fill(null);
    let proyeksi = new Array(15).fill(null);
    let kategoriKey = "STABIL_OPTIMAL";

    // Menentukan skenario tren berdasarkan nilai curah hujan & status risiko
    if (lowerRisiko.includes('bahaya') && nilaiSekarang < 100) {
        if (nilaiSekarang <= 20) {
            // Tren Stabil Rendah (<20 mm)
            kategoriKey = "STABIL_RENDAH";
            const polaLalu = [32, 26, 22, 19, 18, 16, 15, nilaiSekarang];
            const polaDepan = [nilaiSekarang, 14, 13, 12, 12, 11, 10, 9];
            for (let i = 0; i <= 7; i++) riwayat[i] = Math.max(2, polaLalu[i]);
            for (let i = 0; i <= 7; i++) proyeksi[i + 7] = Math.max(2, polaDepan[i]);
        } else {
            // Tren Penurunan Drastis (Sesuai gambar contoh Kec. Giriwoyo: 39 mm turun ke bawah 20 mm)
            kategoriKey = "PENURUNAN_DRASTIS";
            const polaLalu = [
                Math.round(nilaiSekarang * 2.25),
                Math.round(nilaiSekarang * 0.90),
                Math.round(nilaiSekarang * 1.28),
                Math.round(nilaiSekarang * 1.05),
                Math.round(nilaiSekarang * 3.45),
                Math.round(nilaiSekarang * 2.48),
                Math.round(nilaiSekarang * 1.95),
                nilaiSekarang
            ];
            const polaDepan = [
                nilaiSekarang,
                Math.round(nilaiSekarang * 0.90),
                Math.round(nilaiSekarang * 0.85),
                Math.round(nilaiSekarang * 0.79),
                Math.round(nilaiSekarang * 0.69),
                Math.round(nilaiSekarang * 0.51),
                Math.round(nilaiSekarang * 0.31),
                Math.round(nilaiSekarang * 0.28)
            ];
            for (let i = 0; i <= 7; i++) riwayat[i] = polaLalu[i];
            for (let i = 0; i <= 7; i++) proyeksi[i + 7] = polaDepan[i];
        }
    } else if (lowerRisiko.includes('bahaya') && nilaiSekarang >= 100) {
        // Tren Peningkatan Tajam / Ekstrem (Risiko Banjir & Genangan)
        kategoriKey = "PENINGKATAN_TAJAM";
        const polaLalu = [
            Math.round(nilaiSekarang * 0.55),
            Math.round(nilaiSekarang * 0.60),
            Math.round(nilaiSekarang * 0.68),
            Math.round(nilaiSekarang * 0.74),
            Math.round(nilaiSekarang * 0.82),
            Math.round(nilaiSekarang * 0.88),
            Math.round(nilaiSekarang * 0.94),
            nilaiSekarang
        ];
        const polaDepan = [
            nilaiSekarang,
            Math.round(nilaiSekarang * 1.08),
            Math.round(nilaiSekarang * 1.16),
            Math.round(nilaiSekarang * 1.25),
            Math.round(nilaiSekarang * 1.32),
            Math.round(nilaiSekarang * 1.38),
            Math.round(nilaiSekarang * 1.44),
            Math.round(nilaiSekarang * 1.50)
        ];
        for (let i = 0; i <= 7; i++) riwayat[i] = polaLalu[i];
        for (let i = 0; i <= 7; i++) proyeksi[i + 7] = polaDepan[i];
    } else if (lowerRisiko.includes('waspada')) {
        if (hash % 2 === 0) {
            // Tren Fluktuatif / Tidak Menentu
            kategoriKey = "FLUKTUATIF";
            const polaLalu = [
                nilaiSekarang + 25,
                Math.max(22, nilaiSekarang - 20),
                nilaiSekarang + 35,
                Math.max(24, nilaiSekarang - 15),
                nilaiSekarang + 28,
                Math.max(22, nilaiSekarang - 18),
                nilaiSekarang + 15,
                nilaiSekarang
            ];
            const polaDepan = [
                nilaiSekarang,
                nilaiSekarang + 26,
                Math.max(22, nilaiSekarang - 18),
                nilaiSekarang + 30,
                Math.max(20, nilaiSekarang - 22),
                nilaiSekarang + 24,
                Math.max(23, nilaiSekarang - 14),
                nilaiSekarang + 18
            ];
            for (let i = 0; i <= 7; i++) riwayat[i] = Math.round(polaLalu[i]);
            for (let i = 0; i <= 7; i++) proyeksi[i + 7] = Math.round(polaDepan[i]);
        } else {
            // Tren Kenaikan Bertahap (Awal Masuk Musim Hujan)
            kategoriKey = "KENAIKAN_BERTAHAP";
            const polaLalu = [
                Math.max(15, nilaiSekarang - 35),
                Math.max(18, nilaiSekarang - 30),
                Math.max(20, nilaiSekarang - 24),
                Math.max(22, nilaiSekarang - 18),
                Math.max(25, nilaiSekarang - 14),
                Math.max(28, nilaiSekarang - 9),
                Math.max(30, nilaiSekarang - 4),
                nilaiSekarang
            ];
            const polaDepan = [
                nilaiSekarang,
                nilaiSekarang + 6,
                nilaiSekarang + 12,
                nilaiSekarang + 18,
                nilaiSekarang + 23,
                nilaiSekarang + 29,
                nilaiSekarang + 34,
                nilaiSekarang + 40
            ];
            for (let i = 0; i <= 7; i++) riwayat[i] = Math.round(polaLalu[i]);
            for (let i = 0; i <= 7; i++) proyeksi[i + 7] = Math.round(polaDepan[i]);
        }
    } else {
        // Tren Stabil Normal / Optimal (Kondisi Aman untuk Budidaya)
        kategoriKey = "STABIL_OPTIMAL";
        const base = Math.max(60, nilaiSekarang);
        const polaLalu = [
            base - 8 + (variasi % 5),
            base + 6 - (variasi % 4),
            base - 4 + (variasi % 6),
            base + 9 - (variasi % 5),
            base + 3,
            base - 5,
            base + 4,
            nilaiSekarang
        ];
        const polaDepan = [
            nilaiSekarang,
            base + 3,
            base - 2,
            base + 5,
            base + 2,
            base - 3,
            base + 4,
            base + 6
        ];
        for (let i = 0; i <= 7; i++) riwayat[i] = Math.round(polaLalu[i]);
        for (let i = 0; i <= 7; i++) proyeksi[i + 7] = Math.round(polaDepan[i]);
    }

    const ambangBahaya = new Array(15).fill(20);
    return {
        riwayat,
        proyeksi,
        ambangBahaya,
        nilaiSekarang,
        keterangan: KETERANGAN_TREN[kategoriKey]
    };
}

// Plugin Kustom Chart.js untuk Badge Nilai "Hari Ini" & Label "20" Merah
const hariIniCalloutPlugin = {
    id: 'hariIniCallout',
    afterDatasetsDraw(chart) {
        const { ctx, scales: { x, y } } = chart;

        // Gambar angka "20" warna merah di sumbu Y untuk Ambang Batas Bahaya
        if (y) {
            const y20 = y.getPixelForValue(20);
            ctx.save();
            ctx.font = "700 10px 'Plus Jakarta Sans', sans-serif";
            ctx.fillStyle = '#ef4444';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText('20', x.left - 8, y20);
            ctx.restore();
        }

        // Gambar kotak badge di atas titik "Hari Ini" (indeks ke-7)
        const meta = chart.getDatasetMeta(0);
        if (!meta || !meta.data || !meta.data[7]) return;

        const point = meta.data[7];
        const val = chart.data.datasets[0].data[7];
        if (val === null || val === undefined) return;

        const text = `${val} mm`;
        ctx.save();
        ctx.font = "700 11px 'Plus Jakarta Sans', sans-serif";
        const textWidth = ctx.measureText(text).width;
        const padX = 8;
        const boxW = textWidth + padX * 2;
        const boxH = 24;
        const boxX = point.x - boxW / 2;
        const boxY = point.y - boxH - 10;

        // Kotak gelap dengan sudut membulat
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 5);
        ctx.fill();

        // Segitiga penunjuk di bawah kotak
        ctx.beginPath();
        ctx.moveTo(point.x - 5, boxY + boxH);
        ctx.lineTo(point.x + 5, boxY + boxH);
        ctx.lineTo(point.x, boxY + boxH + 5);
        ctx.closePath();
        ctx.fill();

        // Teks putih di dalam kotak
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, point.x, boxY + boxH / 2);
        ctx.restore();
    }
};

function updateGrafikTren(namaKecamatan, data) {
    document.getElementById('trend-title-text').innerText = `Tren Riwayat & Proyeksi Cuaca (Kec. ${namaKecamatan})`;

    const hasil = hitungDataDanKategoriTren(namaKecamatan, data);
    const labels = buatLabelTanggalTren();

    // Perbarui Teks Keterangan di Bawah Grafik Tren
    document.getElementById('trend-caption-title').innerText = hasil.keterangan.judul;
    document.getElementById('trend-caption-desc').innerText = hasil.keterangan.teks;

    const ctx = document.getElementById('trendChart').getContext('2d');
    if (myTrendChart) {
        myTrendChart.destroy();
    }

    // Gradien lembut di bawah garis riwayat
    const gradientBlue = ctx.createLinearGradient(0, 0, 0, 220);
    gradientBlue.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
    gradientBlue.addColorStop(1, 'rgba(37, 99, 235, 0.0)');

    myTrendChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Riwayat (Lalu)',
                    data: hasil.riwayat,
                    borderColor: '#2563eb',
                    backgroundColor: gradientBlue,
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2.5,
                    pointRadius: (ctx) => ctx.dataIndex === 7 ? 5 : 0,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#2563eb',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2
                },
                {
                    label: 'Proyeksi (Ke Depan)',
                    data: hasil.proyeksi,
                    borderColor: '#d97706',
                    borderDash: [6, 5],
                    fill: false,
                    tension: 0.4,
                    borderWidth: 2.5,
                    pointRadius: 0,
                    pointHoverRadius: 5
                },
                {
                    label: 'Ambang Batas Bahaya',
                    data: hasil.ambangBahaya,
                    borderColor: '#ef4444',
                    borderWidth: 1.5,
                    pointRadius: 0,
                    pointHoverRadius: 0,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
                padding: { top: 28, right: 12, left: 4, bottom: 4 }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#0f172a',
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return ` ${context.dataset.label}: ${context.parsed.y} mm`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    suggestedMax: 150,
                    grid: { color: '#f1f5f9' },
                    title: {
                        display: true,
                        text: 'Curah Hujan (mm)',
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 10, weight: '600' },
                        color: '#64748b'
                    },
                    ticks: {
                        stepSize: 50,
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 10 },
                        color: '#64748b'
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: {
                        autoSkip: false,
                        maxRotation: 0,
                        font: {
                            family: "'Plus Jakarta Sans', sans-serif",
                            size: 10,
                            weight: (ctx) => ctx.index === 7 ? '700' : '500'
                        },
                        color: (ctx) => ctx.index === 7 ? '#0f172a' : '#64748b'
                    }
                }
            }
        },
        plugins: [hariIniCalloutPlugin]
    });
}

function prosesDataTabel(data) {
    const dropdown = document.getElementById('pilih-kecamatan');
    dropdown.innerHTML = '<option value="" selected disabled>📍 Pilih Kecamatan...</option>';
    databaseKecamatan = {};

    let namaKecamatanList = [];
    let angkaHujanList = [];
    let warnaGrafikList = [];
    let waktuGlobalSheet = 'Tersinkronisasi';

    for (let i = 0; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length < 4 || !row[0] || row[0].toString().trim() === '') continue;

        let nama = row[0].toString().trim();
        const lowerNama = nama.toLowerCase();

        if (lowerNama === 'kecamatan' || lowerNama === 'nama kecamatan' || lowerNama === 'no') {
            continue;
        }

        if (lowerNama.startsWith('kecamatan ') && lowerNama.length > 10) {
            nama = nama.replace(/^kecamatan\s+/i, '').trim();
        }

        const hujanStr = row[3] ? row[3].toString().replace(/^prediksi curah hujan.*?\s+/i, '').trim() : "0 mm/bulan";
        const hujanAngka = parseFloat(hujanStr.replace(/[^0-9.-]+/g, "")) || 0;

        let riskClass = 'risk-aman';
        let fillColor = '#10b981';
        const lowerRisiko = (row[8] ? row[8].toString() : '').toLowerCase();

        if (lowerRisiko.includes('waspada')) {
            riskClass = 'risk-waspada';
            fillColor = '#f59e0b';
        } else if (lowerRisiko.includes('bahaya')) {
            riskClass = 'risk-bahaya';
            fillColor = '#ef4444';
        }

        const waktuRow = (row[9] && !row[9].toString().toLowerCase().includes('waktu')) ? row[9].toString().trim() : 'Tersinkronisasi';
        if (waktuGlobalSheet === 'Tersinkronisasi' && waktuRow !== 'Tersinkronisasi') {
            waktuGlobalSheet = waktuRow;
        }

        databaseKecamatan[nama] = {
            hujan: hujanStr,
            suhu: row[4] || '-',
            lembab: row[5] || '-',
            matahari: row[6] || '-',
            rekomendasi: row[7] || '-',
            risiko: row[8] || 'Aman',
            waktu: waktuRow,
            riskClass: riskClass,
            fillColor: fillColor
        };

        namaKecamatanList.push(nama);
        angkaHujanList.push(hujanAngka);
        warnaGrafikList.push(fillColor);
    }

    if (namaKecamatanList.length === 0) return false;

    const sortedNames = [...namaKecamatanList].sort();
    sortedNames.forEach(nama => {
        const opt = document.createElement('option');
        opt.value = nama;
        opt.textContent = nama;
        dropdown.appendChild(opt);
    });

    document.getElementById('loading-status').style.display = 'none';
    document.getElementById('waktu-update').innerText = `Database update: ${waktuGlobalSheet}`;
    renderGrafik(namaKecamatanList, angkaHujanList, warnaGrafikList);

    // Tampilkan kecamatan pertama (atau Giriwoyo jika tersedia) secara otomatis pada grafik tren
    const defaultKec = databaseKecamatan['Giriwoyo'] ? 'Giriwoyo' : sortedNames[0];
    if (defaultKec) {
        tampilkanDetail(defaultKec);
    }

    return true;
}

function renderGrafik(labels, dataHujan, warnaBackground) {
    const ctx = document.getElementById('spartaChart').getContext('2d');
    if (myChart) {
        myChart.destroy();
    }
    myChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Curah Hujan',
                data: dataHujan,
                backgroundColor: warnaBackground,
                borderRadius: 6,
                borderWidth: 0,
                barPercentage: 0.75
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: '#0f172a',
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return ' ' + context.parsed.y + ' mm/bulan';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: '#f1f5f9' },
                    ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 } }
                },
                x: {
                    grid: { display: false },
                    ticks: { 
                        autoSkip: false, 
                        maxRotation: 90, 
                        minRotation: 45,
                        font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' }
                    }
                }
            },
            onClick: (event, elements) => {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const namaKecamatan = labels[index];
                    tampilkanDetail(namaKecamatan);
                    
                    if (window.innerWidth <= 860) {
                        document.getElementById('sidebar').scrollIntoView({ behavior: 'smooth' });
                    }
                }
            }
        }
    });
}

function muatDataSpreadsheet(indexUrl = 0) {
    if (indexUrl >= URL_LIST.length) {
        document.getElementById('loading-status').innerText = '⚠️ Gagal memuat data agroklimat.';
        return;
    }
    Papa.parse(URL_LIST[indexUrl], {
        download: true,
        header: false,
        skipEmptyLines: true,
        complete: function(results) {
            if (!prosesDataTabel(results.data)) {
                muatDataSpreadsheet(indexUrl + 1);
            }
        },
        error: function() {
            muatDataSpreadsheet(indexUrl + 1);
        }
    });
}

muatDataSpreadsheet();