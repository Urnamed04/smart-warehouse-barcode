import {
  ClusterCategory,
  KMeansAnalysisResult,
  KMeansFeatureVector,
  KMeansItemResult,
  MasterBarang,
  TransaksiStok,
} from '@/types/warehouse';

const CLUSTER_COLORS: Record<ClusterCategory, string> = {
  'Pergerakan Tinggi': '#e11d48',
  'Pergerakan Sedang': '#d97706',
  'Pergerakan Rendah': '#0284c7',
};

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/**
 * Normalisasi Min-Max ke rentang [0, 1] agar setiap fitur memiliki bobot seimbang.
 */
function normalizeMatrix(matrix: number[][]): number[][] {
  if (matrix.length === 0) return [];
  const dims = matrix[0].length;
  const mins = new Array(dims).fill(Infinity);
  const maxs = new Array(dims).fill(-Infinity);

  for (const row of matrix) {
    for (let d = 0; d < dims; d++) {
      if (row[d] < mins[d]) mins[d] = row[d];
      if (row[d] > maxs[d]) maxs[d] = row[d];
    }
  }

  return matrix.map((row) =>
    row.map((val, d) => {
      const range = maxs[d] - mins[d];
      return range === 0 ? 0 : (val - mins[d]) / range;
    })
  );
}

/**
 * Inisialisasi centroid deterministik berbasis persentil skor pergerakan
 * (rendah, sedang, tinggi) agar hasil konsisten dan stabil.
 */
function initCentroids(normalized: number[][], k: number): number[][] {
  const scored = normalized.map((vec, idx) => ({
    idx,
    // Skor pergerakan dari fitur keluar & perputaran (indeks 0..3)
    score: vec[0] + vec[1] + vec[2] + vec[3],
  }));
  scored.sort((a, b) => a.score - b.score);

  const centroids: number[][] = [];
  for (let c = 0; c < k; c++) {
    const pos = Math.min(
      scored.length - 1,
      Math.floor(((c + 0.5) / k) * scored.length)
    );
    centroids.push([...normalized[scored[pos].idx]]);
  }
  return centroids;
}

export function runKMeansAnalysis(
  items: MasterBarang[],
  transactions: TransaksiStok[],
  periodDays: number = 30
): KMeansAnalysisResult {
  const now = new Date();
  const cutoff = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);

  const activeItems = items.filter((item) => item.status_aktif);
  const outboundInPeriod = transactions.filter(
    (tx) =>
      tx.tipe_transaksi === 'keluar' &&
      new Date(tx.created_at).getTime() >= cutoff.getTime()
  );

  // Validasi kecukupan data: minimal 3 barang aktif dan minimal 3 barang memiliki transaksi keluar
  const itemsWithOutbound = new Set(outboundInPeriod.map((tx) => tx.barang_id));
  if (activeItems.length < 3 || itemsWithOutbound.size < 3) {
    return {
      sufficient_data: false,
      message:
        activeItems.length < 3
          ? `Data belum mencukupi untuk analisis K-Means. Minimal diperlukan 3 barang aktif (saat ini: ${activeItems.length} barang).`
          : `Data transaksi keluar pada periode ${periodDays} hari belum mencukupi. Minimal 3 barang berbeda harus memiliki transaksi keluar (saat ini: ${itemsWithOutbound.size} barang dari ${outboundInPeriod.length} transaksi keluar).`,
      period_days: periodDays,
      analyzed_at: now.toISOString(),
      total_items_analyzed: activeItems.length,
      total_outbound_transactions: outboundInPeriod.length,
      cluster_summary: [],
      items: [],
    };
  }

  // Hitung 5 fitur per barang
  const rawRecords = activeItems.map((item) => {
    const itemTxs = outboundInPeriod.filter((tx) => tx.barang_id === item.id);
    const totalKeluar = itemTxs.reduce((acc, tx) => acc + tx.jumlah, 0);
    const frekuensiKeluar = itemTxs.length;
    const rataRataKeluar =
      frekuensiKeluar > 0 ? totalKeluar / frekuensiKeluar : 0;
    const avgInventory = Math.max(item.stok_saat_ini + totalKeluar / 2, 1);
    const kecepatanPerputaran = Number((totalKeluar / avgInventory).toFixed(2));

    const features: KMeansFeatureVector = {
      total_keluar: totalKeluar,
      frekuensi_keluar: frekuensiKeluar,
      rata_rata_keluar: Number(rataRataKeluar.toFixed(2)),
      kecepatan_perputaran: kecepatanPerputaran,
      sisa_stok: item.stok_saat_ini,
    };

    const vector = [
      features.total_keluar,
      features.frekuensi_keluar,
      features.rata_rata_keluar,
      features.kecepatan_perputaran,
      features.sisa_stok,
    ];

    return { item, features, vector };
  });

  const k = 3;
  const normalized = normalizeMatrix(rawRecords.map((r) => r.vector));
  let centroids = initCentroids(normalized, k);
  let assignments = new Array(rawRecords.length).fill(0);

  for (let iter = 0; iter < 100; iter++) {
    let changed = false;
    const newAssignments = new Array(rawRecords.length).fill(0);

    for (let i = 0; i < normalized.length; i++) {
      let bestCluster = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const dist = euclideanDistance(normalized[i], centroids[c]);
        if (dist < bestDist) {
          bestDist = dist;
          bestCluster = c;
        }
      }
      newAssignments[i] = bestCluster;
      if (newAssignments[i] !== assignments[i]) {
        changed = true;
      }
    }

    assignments = newAssignments;
    if (!changed && iter > 0) break;

    // Update centroids
    const dims = normalized[0].length;
    const sums = Array.from({ length: k }, () => new Array(dims).fill(0));
    const counts = new Array(k).fill(0);

    for (let i = 0; i < normalized.length; i++) {
      const c = assignments[i];
      counts[c]++;
      for (let d = 0; d < dims; d++) {
        sums[c][d] += normalized[i][d];
      }
    }

    centroids = centroids.map((oldCentroid, c) => {
      if (counts[c] === 0) return oldCentroid;
      return sums[c].map((s) => s / counts[c]);
    });
  }

  // Ranking cluster berdasarkan rata-rata skor pergerakan (total_keluar + frekuensi + perputaran)
  const clusterStats = Array.from({ length: k }, (_, c) => {
    const members = rawRecords.filter((_, idx) => assignments[idx] === c);
    if (members.length === 0) {
      return { clusterIdx: c, movementScore: -1 };
    }
    const avgNormScore =
      members.reduce((acc, m) => {
        const idx = rawRecords.indexOf(m);
        const v = normalized[idx];
        return acc + v[0] * 0.4 + v[1] * 0.3 + v[3] * 0.3;
      }, 0) / members.length;
    return { clusterIdx: c, movementScore: avgNormScore };
  });

  clusterStats.sort((a, b) => b.movementScore - a.movementScore);

  const labelMap = new Map<number, ClusterCategory>();
  const orderedLabels: ClusterCategory[] = [
    'Pergerakan Tinggi',
    'Pergerakan Sedang',
    'Pergerakan Rendah',
  ];
  clusterStats.forEach((st, rank) => {
    labelMap.set(st.clusterIdx, orderedLabels[rank]);
  });

  const results: KMeansItemResult[] = rawRecords.map((rec, idx) => {
    const cIdx = assignments[idx];
    const label = labelMap.get(cIdx) || 'Pergerakan Rendah';
    const f = rec.features;

    let alasan = '';
    let rekomendasi = '';

    if (label === 'Pergerakan Tinggi') {
      alasan = `Total keluar ${f.total_keluar} ${rec.item.satuan} dalam ${f.frekuensi_keluar} transaksi (perputaran ${f.kecepatan_perputaran}x). Permintaan sangat aktif.`;
      rekomendasi =
        rec.item.stok_saat_ini <= rec.item.stok_minimum
          ? 'Prioritas tinggi: Segera lakukan restock dan naikkan stok minimum agar tidak terjadi kehabisan stok.'
          : 'Pertahankan buffer stok aman, tempatkan di rak yang mudah dijangkau petugas.';
    } else if (label === 'Pergerakan Sedang') {
      alasan = `Total keluar ${f.total_keluar} ${rec.item.satuan} dalam ${f.frekuensi_keluar} transaksi (rata-rata ${f.rata_rata_keluar} per transaksi). Pergerakan stabil.`;
      rekomendasi =
        rec.item.stok_saat_ini <= rec.item.stok_minimum
          ? 'Jadwalkan pengadaan rutin dalam waktu dekat karena stok mendekati batas minimum.'
          : 'Pantau stok secara berkala sesuai siklus pengadaan normal.';
    } else {
      alasan = `Total keluar ${f.total_keluar} ${rec.item.satuan} (${f.frekuensi_keluar} transaksi) dengan sisa stok ${f.sisa_stok} ${rec.item.satuan}. Pergerakan lambat.`;
      rekomendasi =
        f.sisa_stok > rec.item.stok_minimum * 3
          ? 'Hindari pembelian berlebih sementara waktu; evaluasi alokasi ruang rak.'
          : 'Lakukan pemesanan hanya saat stok benar-benar mendekati batas minimum.';
    }

    return {
      barang_id: rec.item.id,
      barcode: rec.item.barcode,
      kode_barang: rec.item.kode_barang,
      nama_barang: rec.item.nama_barang,
      kategori: rec.item.kategori,
      satuan: rec.item.satuan,
      cluster_index: cIdx,
      cluster_label: label,
      features: f,
      alasan,
      rekomendasi,
    };
  });

  // Sort results by Pergerakan Tinggi -> Sedang -> Rendah, then total_keluar desc
  const rankOrder: Record<ClusterCategory, number> = {
    'Pergerakan Tinggi': 0,
    'Pergerakan Sedang': 1,
    'Pergerakan Rendah': 2,
  };
  results.sort((a, b) => {
    const rDiff = rankOrder[a.cluster_label] - rankOrder[b.cluster_label];
    if (rDiff !== 0) return rDiff;
    return b.features.total_keluar - a.features.total_keluar;
  });

  const cluster_summary = orderedLabels.map((label) => {
    const members = results.filter((r) => r.cluster_label === label);
    const count = members.length;
    return {
      label,
      count,
      avg_total_keluar:
        count > 0
          ? Number(
              (
                members.reduce((s, m) => s + m.features.total_keluar, 0) / count
              ).toFixed(1)
            )
          : 0,
      avg_frekuensi:
        count > 0
          ? Number(
              (
                members.reduce((s, m) => s + m.features.frekuensi_keluar, 0) /
                count
              ).toFixed(1)
            )
          : 0,
      avg_perputaran:
        count > 0
          ? Number(
              (
                members.reduce(
                  (s, m) => s + m.features.kecepatan_perputaran,
                  0
                ) / count
              ).toFixed(2)
            )
          : 0,
      color: CLUSTER_COLORS[label],
    };
  });

  return {
    sufficient_data: true,
    message: `Analisis K-Means berhasil mengelompokkan ${results.length} barang aktif berdasarkan ${outboundInPeriod.length} transaksi keluar dalam ${periodDays} hari terakhir.`,
    period_days: periodDays,
    analyzed_at: now.toISOString(),
    total_items_analyzed: results.length,
    total_outbound_transactions: outboundInPeriod.length,
    cluster_summary,
    items: results,
  };
}
