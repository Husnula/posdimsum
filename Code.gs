/**
 * POS TERAS FOODIES - BACKEND GOOGLE APPS SCRIPT
 * Database: Google Sheets (Spreadsheet ID: 1Fl8fT9NJOUq_iktrdp_GkTBatiwY_NyoSPPJm-C6OWo)
 *
 * FITUR:
 * 1. setupDatabase(): Otomatis membuat 6 sheets, format kolom, dan inisialisasi menu riil Teras Foodies
 * 2. doGet(e): API endpoint untuk mengambil menu, pengaturan, rekapan penjualan, dan status koneksi
 * 3. doPost(e): API endpoint untuk menyimpan transaksi, sinkronisasi batch offline, dan pengeluaran
 *
 * CARA INSTALLASI:
 * 1. Buka Google Sheets target
 * 2. Klik Extensions > Apps Script
 * 3. Ganti seluruh isi Code.gs dengan kode ini
 * 4. Pilih fungsi 'setupDatabase' lalu klik tombol 'Run' (Beri izin akses Google jika diminta)
 * 5. Klik tombol 'Deploy' > 'New deployment' > Pilih 'Web app'
 *    - Execute as: 'Me'
 *    - Who has access: 'Anyone'
 * 6. Salin URL Web App yang dihasilkan untuk dimasukkan ke konfigurasi frontend POS
 */

// KONFIGURASI GLOBAL
const SHEET_NAMES = {
  MENU: 'Menu',
  TRANSAKSI: 'Transaksi',
  DETAIL: 'Detail_Transaksi',
  PENGELUARAN: 'Pengeluaran_Operasional',
  SHIFT: 'Shift_Kasir',
  PENGATURAN: 'Pengaturan',
  MUTASI: 'Mutasi_Stok'
};

const DEVELOPER_WA = '6288228511309';

// Versi backend. Berguna untuk memastikan deployment Apps Script sudah diperbarui.
const API_VERSION = '2026-12-12-duplicate-fix';

/**
 * Menu Kustom di Google Sheets
 */
function onOpen() {
  try {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('POS Teras Foodies')
      .addItem('🚀 Setup / Perbarui Database', 'setupDatabase')
      .addItem('🔧 Perbaiki Format Tanggal Transaksi', 'repairTransactionDates')
      .addItem('🧹 Bersihkan Transaksi Duplikat', 'removeDuplicateTransactions')
      .addSeparator()
      .addItem('➕ Tambah Menu Chocolatos', 'tambahMenuChocolatos')
      .addToUi();
  } catch (err) {
    // Abaikan jika dijalankan di context tanpa UI
  }
}

/**
 * Inisialisasi struktur database Google Sheets secara otomatis
 * WAJIB dijalankan satu kali saat setup awal
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. SETUP SHEET MENU
  let sheetMenu = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheetMenu) {
    sheetMenu = ss.insertSheet(SHEET_NAMES.MENU);
  }
  const headersMenu = [
    'ID_Menu', 'Kategori', 'Nama_Menu', 'Varian', 
    'Harga_Jual', 'Harga_Modal', 'Stok_Tersedia', 'Status_Aktif', 
    'Gambar_URL', 'Keterangan', 'Min_Stok_Alert'
  ];
  setupSheetHeader(sheetMenu, headersMenu, '#E03E1A');

  // Jika kolom Min_Stok_Alert belum ada di sheet yang sudah ada datanya, tambahkan
  if (sheetMenu.getLastRow() > 1 && sheetMenu.getLastColumn() < 11) {
    sheetMenu.getRange(1, 11).setValue('Min_Stok_Alert').setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#E03E1A');
    const existingRows = sheetMenu.getLastRow() - 1;
    const defaultMinAlerts = [];
    for (let r = 0; r < existingRows; r++) {
      defaultMinAlerts.push([5]);
    }
    sheetMenu.getRange(2, 11, existingRows, 1).setValues(defaultMinAlerts);
  }

  // Isi data awal menu riil Teras Foodies jika sheet masih kosong
  if (sheetMenu.getLastRow() <= 1) {
    const initialMenuItems = [
      // Dimsum Original
      ['MNU-001', 'Dimsum Original', 'Dimsum Ori 4 pcs', '4 pcs', 10000, 6000, 999, 'Aktif', '', 'Dimsum kukus gurih lembut isi ayam', 5],
      ['MNU-002', 'Dimsum Original', 'Dimsum Ori 6 pcs', '6 pcs', 15000, 9000, 999, 'Aktif', '', 'Dimsum kukus gurih lembut isi ayam', 5],
      ['MNU-003', 'Dimsum Original', 'Dimsum Ori 8 pcs', '8 pcs', 20000, 12000, 999, 'Aktif', '', 'Dimsum kukus gurih lembut isi ayam', 5],
      
      // Dimsum Mentai
      ['MNU-004', 'Dimsum Mentai', 'Dimsum Mentai 4 pcs', '4 pcs', 12000, 7500, 999, 'Aktif', '', 'Dimsum dengan saus mentai gurih creamy', 5],
      ['MNU-005', 'Dimsum Mentai', 'Dimsum Mentai 6 pcs', '6 pcs', 20000, 12000, 999, 'Aktif', '', 'Dimsum dengan saus mentai gurih creamy', 5],
      ['MNU-006', 'Dimsum Mentai', 'Dimsum Mentai 8 pcs', '8 pcs', 24000, 15000, 999, 'Aktif', '', 'Dimsum dengan saus mentai gurih creamy', 5],
      
      // Dimsum Hot Lava
      ['MNU-007', 'Dimsum Hot Lava', 'Dimsum Hot Lava 4 pcs', '4 pcs', 12000, 7500, 999, 'Aktif', '', 'Dimsum dengan siraman saus lava pedas membara', 5],
      ['MNU-008', 'Dimsum Hot Lava', 'Dimsum Hot Lava 6 pcs', '6 pcs', 20000, 12000, 999, 'Aktif', '', 'Dimsum dengan siraman saus lava pedas membara', 5],
      ['MNU-009', 'Dimsum Hot Lava', 'Dimsum Hot Lava 8 pcs', '8 pcs', 24000, 15000, 999, 'Aktif', '', 'Dimsum dengan siraman saus lava pedas membara', 5],
      
      // Wonton Chili Oil
      ['MNU-010', 'Wonton', 'Wonton Goreng', 'Porsi', 10000, 6000, 999, 'Aktif', '', 'Wonton renyah dengan chili oil spesial', 5],
      ['MNU-011', 'Wonton', 'Wonton Rebus', 'Porsi', 10000, 6000, 999, 'Aktif', '', 'Wonton kuah lembut berpadu chili oil aromatik', 5],
      
      // Basreng Chili Oil
      ['MNU-012', 'Basreng', 'Basreng Mini', 'Mini', 5000, 3000, 999, 'Aktif', '', 'Basreng pedas gurih porsi mini', 5],
      ['MNU-013', 'Basreng', 'Basreng Jumbo', 'Jumbo', 10000, 6000, 999, 'Aktif', '', 'Basreng pedas gurih porsi jumbo mantap', 5],
      
      // Mie Jebew
      ['MNU-014', 'Mie Jebew', 'Mie Jebew Ori', 'Standar', 8000, 5000, 999, 'Aktif', '', 'Mie pedas jebew gurih pedas khas', 5],
      ['MNU-015', 'Mie Jebew', 'Mie Jebew Wonton', 'Wonton', 12000, 7500, 999, 'Aktif', '', 'Mie jebew dengan topping wonton gurih', 5],
      ['MNU-016', 'Mie Jebew', 'Mie Jebew Sosis', 'Sosis', 12000, 7500, 999, 'Aktif', '', 'Mie jebew dengan topping sosis lezat', 5],
      ['MNU-017', 'Mie Jebew', 'Mie Jebew Bakso', 'Bakso', 13000, 8000, 999, 'Aktif', '', 'Mie jebew dengan topping bakso kenyal', 5],
      ['MNU-018', 'Mie Jebew', 'Mie Jebew Bakso Jumbo', 'Jumbo', 15000, 9500, 999, 'Aktif', '', 'Mie jebew dengan topping bakso ukuran jumbo', 5],
      
      // Minuman Segar
      ['MNU-019', 'Minuman', 'Es Teh', 'Gelas', 3000, 1000, 999, 'Aktif', '', 'Es teh manis melati segar dingin', 5],
      ['MNU-020', 'Minuman', 'Es Nutrisari', 'Gelas', 4000, 1500, 999, 'Aktif', '', 'Es sari jeruk segar nutrisari', 5],
      ['MNU-021', 'Minuman', 'Es Milo', 'Gelas', 5000, 2500, 999, 'Aktif', '', 'Es susu cokelat milo pekat', 5],
      ['MNU-022', 'Minuman', 'Es Beng-Beng', 'Gelas', 5000, 2500, 999, 'Aktif', '', 'Es cokelat lezat beng-beng drink', 5],
      ['MNU-023', 'Minuman', 'Es Jeruk Peras', 'Gelas', 5000, 2000, 999, 'Aktif', '', 'Es jeruk peras alami segar asam manis', 5],
      ['MNU-024', 'Minuman', 'Es Goodday', 'Gelas', 5000, 2500, 999, 'Aktif', '', 'Es kopi moccacino goodday segar', 5],
      ['MNU-027', 'Minuman', 'Es Chocolatos', 'Gelas', 5000, 2500, 999, 'Aktif', '', 'Es cokelat chocolatos lezat dingin segar', 5],
      
      // Birthday Dimsum
      ['MNU-025', 'Birthday Dimsum', 'Dimsum Birthday Isi 6', 'Isi 6', 25000, 15000, 999, 'Aktif', '', 'Dimsum saus mentai, free chili oil, sendok, topping, tissue, paper, tulisan keju max 5 simbol', 5],
      ['MNU-026', 'Birthday Dimsum', 'Dimsum Birthday Isi 16', 'Isi 16', 65000, 38000, 999, 'Aktif', '', 'Dimsum saus mentai, free chili oil, sendok, topping, tissue, paper, tulisan keju max 5 simbol', 5]
    ];
    sheetMenu.getRange(2, 1, initialMenuItems.length, initialMenuItems[0].length).setValues(initialMenuItems);
  }

  // 2. SETUP SHEET TRANSAKSI
  let sheetTransaksi = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  if (!sheetTransaksi) {
    sheetTransaksi = ss.insertSheet(SHEET_NAMES.TRANSAKSI);
  }
  const headersTransaksi = [
    'ID_Transaksi', 'Tanggal', 'Jam', 'Kasir', 'Tipe_Pesanan', 
    'Metode_Pembayaran', 'Subtotal', 'Diskon', 'Biaya_Lain', 
    'Total_Akhir', 'Uang_Diterima', 'Kembalian', 'Status_Bayar', 
    'Status_Sync', 'Catatan'
  ];
  setupSheetHeader(sheetTransaksi, headersTransaksi, '#1E293B');
  sheetTransaksi.getRange('B:C').setNumberFormat('@');

  // 3. SETUP SHEET DETAIL TRANSAKSI
  let sheetDetail = ss.getSheetByName(SHEET_NAMES.DETAIL);
  if (!sheetDetail) {
    sheetDetail = ss.insertSheet(SHEET_NAMES.DETAIL);
  }
  const headersDetail = [
    'ID_Detail', 'ID_Transaksi', 'ID_Menu', 'Nama_Menu', 
    'Varian', 'Harga_Satuan', 'Qty', 'Subtotal_Item', 'Catatan_Item'
  ];
  setupSheetHeader(sheetDetail, headersDetail, '#334155');

  // 4. SETUP SHEET PENGELUARAN OPERASIONAL
  let sheetPengeluaran = ss.getSheetByName(SHEET_NAMES.PENGELUARAN);
  if (!sheetPengeluaran) {
    sheetPengeluaran = ss.insertSheet(SHEET_NAMES.PENGELUARAN);
  }
  const headersPengeluaran = [
    'ID_Pengeluaran', 'Tanggal', 'Jam', 'Kategori', 'Nominal', 'Keterangan', 'Dicatat_Oleh'
  ];
  setupSheetHeader(sheetPengeluaran, headersPengeluaran, '#475569');

  // 5. SETUP SHEET SHIFT KASIR
  let sheetShift = ss.getSheetByName(SHEET_NAMES.SHIFT);
  if (!sheetShift) {
    sheetShift = ss.insertSheet(SHEET_NAMES.SHIFT);
  }
  const headersShift = [
    'ID_Shift', 'Tanggal', 'Kasir', 'Jam_Buka', 'Jam_Tutup', 
    'Modal_Awal', 'Penjualan_Tunai', 'Penjualan_NonTunai', 
    'Pengeluaran_Kas', 'Kas_Diharapkan', 'Kas_Aktual', 'Selisih_Kas', 'Status_Shift'
  ];
  setupSheetHeader(sheetShift, headersShift, '#0F766E');

  // 6. SETUP SHEET PENGATURAN
  let sheetPengaturan = ss.getSheetByName(SHEET_NAMES.PENGATURAN);
  if (!sheetPengaturan) {
    sheetPengaturan = ss.insertSheet(SHEET_NAMES.PENGATURAN);
  }
  const headersPengaturan = ['Kunci', 'Nilai', 'Keterangan'];
  setupSheetHeader(sheetPengaturan, headersPengaturan, '#B45309');

  if (sheetPengaturan.getLastRow() <= 1) {
    const defaultSettings = [
      ['NAMA_TOKO', 'Teras Foodies', 'Nama gerai usaha'],
      ['SLOGAN', 'Dimsum & Mie Jebew Lezat', 'Slogan struk'],
      ['ALAMAT', 'Jalan Jaya Rengel-Widang, Ds. Kedungrojo, 100 m Timur Tugu', 'Alamat gerai'],
      ['WHATSAPP_TOKO', '0857-3027-2661', 'Kontak pemesanan'],
      ['WHATSAPP_DEV', DEVELOPER_WA, 'Kontak developer untuk upgrade fitur'],
      ['HEADER_STRUK', 'Selamat Menikmati Kuliner Teras Foodies', 'Teks pembuka struk'],
      ['FOOTER_STRUK', 'Terima Kasih Atas Kunjungan Anda! IG/TikTok: @terasfoodies2', 'Teks penutup struk'],
      ['PIN_KASIR', '1234', 'PIN akses kasir standar'],
      ['PIN_OWNER', 'alfian1991', 'PIN akses laporan owner'],
      ['KUNCI_FITUR_PRO', 'TERKUNCI', 'Status fitur tambahan (Shift, Pengeluaran, Export)']
    ];
    sheetPengaturan.getRange(2, 1, defaultSettings.length, defaultSettings[0].length).setValues(defaultSettings);
  }

  // 7. SETUP SHEET MUTASI STOK (Buku Besar Keluar-Masuk & Opname Bahan)
  let sheetMutasi = ss.getSheetByName(SHEET_NAMES.MUTASI);
  if (!sheetMutasi) {
    sheetMutasi = ss.insertSheet(SHEET_NAMES.MUTASI);
  }
  const headersMutasi = [
    'ID_Mutasi', 'Tanggal', 'Jam', 'ID_Menu', 'Nama_Menu', 
    'Tipe_Mutasi', 'Qty_Mutasi', 'Stok_Sebelum', 'Stok_Sesudah', 
    'Keterangan', 'Operator'
  ];
  setupSheetHeader(sheetMutasi, headersMutasi, '#4F46E5');

  SpreadsheetApp.flush();
  Logger.log('Database POS Teras Foodies berhasil disiapkan lengkap dengan Mutasi Stok!');
}

/**
 * Format helper untuk baris header sheet
 */
function setupSheetHeader(sheet, headers, hexColor) {
  const headerRange = sheet.getRange(1, 1, 1, headers.length);
  headerRange.setValues([headers]);
  headerRange.setFontWeight('bold');
  headerRange.setFontColor('#FFFFFF');
  headerRange.setBackground(hexColor);
  sheet.setFrozenRows(1);
  for (let c = 1; c <= headers.length; c++) {
    sheet.autoResizeColumn(c);
  }
}

/**
 * Handler GET HTTP Request (REST API)
 */
function doGet(e) {
  try {
    const params = e ? e.parameter : {};
    const action = params.action || 'ping';

    if (action === 'ping') {
      return createJsonResponse({
        status: 'success',
        message: 'POS Teras Foodies API Online',
        version: API_VERSION,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getMenu') {
      const includeAll = (params.all === '1' || params.all === 'true' || params.status === 'all');
      return handleGetMenu(includeAll);
    }

    if (action === 'getSettings') {
      return handleGetSettings();
    }

    if (action === 'getReports') {
      // Jika request meminta data lengkap komprehensif untuk ekspor Excel
      if (params.full === '1' || params.full === 'true' || params.export === '1') {
        return handleGetExportReport(params);
      }
      let filter = (params.date || params.period || '').toString().trim();
      if (!filter || filter.toLowerCase() === 'today') {
        filter = getTodayFormatted();
      } else if (filter.toLowerCase() === 'all' || filter.toLowerCase() === 'semua') {
        filter = 'all';
      }
      return handleGetReports(filter);
    }

    if (action === 'getExportReport' || action === 'getFullReport') {
      return handleGetExportReport(params);
    }

    if (action === 'getTransactionIds') {
      return handleGetTransactionIds();
    }

    if (action === 'repairDates') {
      return createJsonResponse(repairTransactionDates());
    }

    return createJsonResponse({
      status: 'error',
      message: 'Action tidak dikenal: ' + action
    });
  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.message
    });
  }
}

/**
 * Handler POST HTTP Request (Simpan Transaksi, Batch Sync, CRUD Menu, Manajemen Stok)
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Payload data POST kosong.');
    }

    const payload = JSON.parse(e.postData.contents);
    const action = payload.action || 'saveTransaction';

    if (action === 'saveTransaction') {
      return handleSaveTransaction(payload.data);
    }

    if (action === 'syncBatchTransactions') {
      return handleSyncBatchTransactions(payload.items);
    }

    if (action === 'saveExpense') {
      return handleSaveExpense(payload.data);
    }

    if (action === 'saveMenu') {
      return handleSaveMenu(payload.data);
    }

    if (action === 'deleteMenu') {
      return handleDeleteMenu(payload.id, payload.hardDelete);
    }

    if (action === 'updateStockBatch') {
      return handleUpdateStockBatch(payload);
    }

    return createJsonResponse({
      status: 'error',
      message: 'Action POST tidak dikenal: ' + action
    });
  } catch (err) {
    return createJsonResponse({
      status: 'error',
      message: err.message
    });
  }
}

/**
 * Mengambil daftar menu dari sheet Menu
 * @param {boolean} includeAll - Jika true, sertakan menu yang berstatus Nonaktif
 */
function handleGetMenu(includeAll) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheet) {
    throw new Error('Sheet Menu belum dibuat. Jalankan setupDatabase() dahulu.');
  }

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return createJsonResponse({ status: 'success', data: [] });
  }

  const numCols = Math.max(11, sheet.getLastColumn());
  const rawData = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  const menuList = [];

  for (let i = 0; i < rawData.length; i++) {
    const row = rawData[i];
    const statusAktif = String(row[7] || '').trim().toLowerCase();
    const isAktif = (statusAktif === 'aktif' || statusAktif === 'true' || statusAktif === '');
    
    // Hanya masukkan menu yang aktif, kecuali jika includeAll diminta (untuk Kelola Menu)
    if (includeAll || isAktif) {
      const stokVal = row[6];
      menuList.push({
        id: String(row[0] || ''),
        kategori: String(row[1] || 'Dimsum Original'),
        nama: String(row[2] || ''),
        varian: String(row[3] || 'Standar'),
        harga: Number(row[4]) || 0,
        modal: Number(row[5]) || 0,
        stok: stokVal === 'Unlimited' ? 'Unlimited' : (isNaN(Number(stokVal)) ? 999 : Number(stokVal)),
        status: isAktif ? 'Aktif' : 'Nonaktif',
        gambar: String(row[8] || ''),
        keterangan: String(row[9] || ''),
        minStok: (row[10] !== undefined && row[10] !== '') ? (Number(row[10]) || 5) : 5
      });
    }
  }

  return createJsonResponse({
    status: 'success',
    total: menuList.length,
    data: menuList
  });
}

/**
 * Menyimpan menu baru atau mengupdate menu yang sudah ada (CRUD)
 */
function handleSaveMenu(data) {
  if (!data || !data.nama || data.harga === undefined) {
    throw new Error('Nama menu dan harga jual wajib diisi.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheet) {
    setupDatabase();
    sheet = ss.getSheetByName(SHEET_NAMES.MENU);
  }

  const lastRow = sheet.getLastRow();
  let rowIndex = -1;
  let menuId = data.id ? String(data.id).trim() : '';

  if (lastRow > 1) {
    const idList = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    if (menuId) {
      for (let i = 0; i < idList.length; i++) {
        if (String(idList[i][0]).trim().toUpperCase() === menuId.toUpperCase()) {
          rowIndex = i + 2; // Baris 1 adalah header
          break;
        }
      }
    }
  }

  // Jika ID belum ada, generate otomatis (MNU-xxx)
  if (rowIndex === -1) {
    if (!menuId || menuId.startsWith('NEW') || menuId === '') {
      let maxNum = 27;
      if (lastRow > 1) {
        const idList = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < idList.length; i++) {
          const match = String(idList[i][0]).match(/MNU-(\d+)/i);
          if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxNum) maxNum = num;
          }
        }
      }
      menuId = 'MNU-' + String(maxNum + 1).padStart(3, '0');
    }
  }

  const stokVal = data.stok === 'Unlimited' ? 'Unlimited' : (data.stok !== undefined && !isNaN(Number(data.stok)) ? Number(data.stok) : 999);
  const minStokVal = (data.minStok !== undefined && !isNaN(Number(data.minStok))) ? Number(data.minStok) : 5;
  const statusVal = data.status && data.status.toLowerCase() === 'nonaktif' ? 'Nonaktif' : 'Aktif';

  const rowValues = [
    menuId,
    data.kategori || 'Dimsum Original',
    data.nama,
    data.varian || 'Standar',
    Number(data.harga) || 0,
    Number(data.modal) || 0,
    stokVal,
    statusVal,
    data.gambar || '',
    data.keterangan || '',
    minStokVal
  ];

  let isNew = false;
  let prevStock = 0;

  if (rowIndex > 1) {
    // Update data baris yang ada
    const oldRow = sheet.getRange(rowIndex, 1, 1, 11).getValues()[0];
    prevStock = oldRow[6] === 'Unlimited' ? 'Unlimited' : (Number(oldRow[6]) || 0);
    sheet.getRange(rowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    // Append baris baru
    isNew = true;
    sheet.appendRow(rowValues);
    rowIndex = sheet.getLastRow();
  }

  // Catat riwayat perubahan stok di sheet Mutasi_Stok
  if (stokVal !== 'Unlimited' && typeof stokVal === 'number') {
    if (isNew && stokVal > 0) {
      logMutasiStok(menuId, `${data.nama} (${data.varian || 'Standar'})`, 'RESTOCK_MASUK', stokVal, 0, stokVal, 'Stok awal menu baru', data.operator || 'Kasir/Owner');
    } else if (!isNew && prevStock !== 'Unlimited' && prevStock !== stokVal) {
      const diff = stokVal - Number(prevStock);
      logMutasiStok(menuId, `${data.nama} (${data.varian || 'Standar'})`, diff > 0 ? 'RESTOCK_MASUK' : 'OPNAME_PENYESUAIAN', diff, prevStock, stokVal, 'Penyesuaian form menu', data.operator || 'Kasir/Owner');
    }
  }

  SpreadsheetApp.flush();

  return createJsonResponse({
    status: 'success',
    message: isNew ? `Menu "${data.nama}" berhasil ditambahkan.` : `Menu "${data.nama}" berhasil diperbarui.`,
    data: {
      id: menuId,
      kategori: rowValues[1],
      nama: rowValues[2],
      varian: rowValues[3],
      harga: rowValues[4],
      modal: rowValues[5],
      stok: rowValues[6],
      status: rowValues[7],
      gambar: rowValues[8],
      keterangan: rowValues[9],
      minStok: rowValues[10]
    }
  });
}

/**
 * Menghapus atau menonaktifkan menu (Soft Delete / Hard Delete)
 */
function handleDeleteMenu(id, hardDelete) {
  if (!id) {
    throw new Error('ID menu wajib disertakan.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheet) {
    throw new Error('Sheet Menu tidak ditemukan.');
  }

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    throw new Error('Sheet Menu masih kosong.');
  }

  const idList = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  let rowIndex = -1;
  for (let i = 0; i < idList.length; i++) {
    if (String(idList[i][0]).trim().toUpperCase() === String(id).trim().toUpperCase()) {
      rowIndex = i + 2;
      break;
    }
  }

  if (rowIndex === -1) {
    throw new Error('Menu dengan ID ' + id + ' tidak ditemukan.');
  }

  const menuName = sheet.getRange(rowIndex, 3).getValue();

  if (hardDelete === true) {
    sheet.deleteRow(rowIndex);
    SpreadsheetApp.flush();
    return createJsonResponse({
      status: 'success',
      message: `Menu ${menuName} (${id}) berhasil dihapus permanen.`
    });
  } else {
    // Soft delete: Ubah status menjadi 'Nonaktif'
    sheet.getRange(rowIndex, 8).setValue('Nonaktif');
    SpreadsheetApp.flush();
    return createJsonResponse({
      status: 'success',
      message: `Menu ${menuName} (${id}) dinonaktifkan.`
    });
  }
}

/**
 * Memperbarui stok multi-item dalam satu batch (Restock Cepat & Stok Opname)
 */
function handleUpdateStockBatch(payload) {
  if (!payload || !payload.items || !Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error('Data items pembaruan stok tidak boleh kosong.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetMenu = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheetMenu) {
    throw new Error('Sheet Menu tidak ditemukan.');
  }

  const lastRow = sheetMenu.getLastRow();
  if (lastRow <= 1) {
    throw new Error('Sheet Menu kosong.');
  }

  const numCols = Math.max(10, sheetMenu.getLastColumn());
  const rawMenu = sheetMenu.getRange(2, 1, lastRow - 1, numCols).getValues();
  const idToRowMap = {};
  for (let i = 0; i < rawMenu.length; i++) {
    const mId = String(rawMenu[i][0]).trim().toUpperCase();
    idToRowMap[mId] = {
      rowIndex: i + 2,
      nama: String(rawMenu[i][2]),
      varian: String(rawMenu[i][3]),
      stok: rawMenu[i][6]
    };
  }

  const tipeMutasi = payload.tipeMutasi || 'RESTOCK_MASUK';
  const operator = payload.operator || 'Kasir';
  const keterangan = payload.keterangan || (tipeMutasi === 'RESTOCK_MASUK' ? 'Restock Cepat' : 'Stok Opname Shift');
  const now = new Date();

  const mutasiRows = [];
  const updatedItems = [];

  for (let j = 0; j < payload.items.length; j++) {
    const item = payload.items[j];
    const mId = String(item.id || '').trim().toUpperCase();
    if (idToRowMap[mId]) {
      const info = idToRowMap[mId];
      const stokSebelum = info.stok === 'Unlimited' ? 'Unlimited' : (Number(info.stok) || 0);
      let stokBaru = item.stokBaru;
      let qtyMutasi = item.qtyMutasi;

      if (stokBaru === undefined && qtyMutasi !== undefined && stokSebelum !== 'Unlimited') {
        stokBaru = Math.max(0, Number(stokSebelum) + Number(qtyMutasi));
      } else if (stokBaru !== undefined && qtyMutasi === undefined && stokSebelum !== 'Unlimited') {
        qtyMutasi = Number(stokBaru) - Number(stokSebelum);
      }

      // Update stok di Sheet Menu
      sheetMenu.getRange(info.rowIndex, 7).setValue(stokBaru);

      // Siapkan baris log Mutasi
      const mutasiId = 'STK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd-HHmmss') + '-' + String(j + 1).padStart(2, '0');
      const itemKeterangan = item.alasan ? `${keterangan} (${item.alasan})` : keterangan;

      mutasiRows.push([
        mutasiId,
        formatDateIndo(now),
        formatTimeIndo(now),
        item.id,
        `${info.nama} (${info.varian})`,
        tipeMutasi,
        Number(qtyMutasi) || 0,
        stokSebelum,
        stokBaru,
        itemKeterangan,
        operator
      ]);

      updatedItems.push({
        id: item.id,
        stokSebelum: stokSebelum,
        stokBaru: stokBaru,
        qtyMutasi: qtyMutasi
      });
    }
  }

  // Simpan mutasi rows ke Sheet Mutasi_Stok
  if (mutasiRows.length > 0) {
    let sheetMutasi = ss.getSheetByName(SHEET_NAMES.MUTASI);
    if (!sheetMutasi) {
      sheetMutasi = ss.insertSheet(SHEET_NAMES.MUTASI);
      const headersMutasi = [
        'ID_Mutasi', 'Tanggal', 'Jam', 'ID_Menu', 'Nama_Menu', 
        'Tipe_Mutasi', 'Qty_Mutasi', 'Stok_Sebelum', 'Stok_Sesudah', 
        'Keterangan', 'Operator'
      ];
      setupSheetHeader(sheetMutasi, headersMutasi, '#4F46E5');
    }
    const nextRow = sheetMutasi.getLastRow() + 1;
    sheetMutasi.getRange(nextRow, 1, mutasiRows.length, mutasiRows[0].length).setValues(mutasiRows);
  }

  SpreadsheetApp.flush();

  return createJsonResponse({
    status: 'success',
    message: `${updatedItems.length} stok menu berhasil diperbarui.`,
    data: updatedItems
  });
}

/**
 * Mencatat satu entri riwayat mutasi stok
 */
function logMutasiStok(idMenu, namaMenu, tipeMutasi, qtyMutasi, stokSebelum, stokSesudah, keterangan, operator) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheetMutasi = ss.getSheetByName(SHEET_NAMES.MUTASI);
    if (!sheetMutasi) {
      sheetMutasi = ss.insertSheet(SHEET_NAMES.MUTASI);
      const headersMutasi = [
        'ID_Mutasi', 'Tanggal', 'Jam', 'ID_Menu', 'Nama_Menu', 
        'Tipe_Mutasi', 'Qty_Mutasi', 'Stok_Sebelum', 'Stok_Sesudah', 
        'Keterangan', 'Operator'
      ];
      setupSheetHeader(sheetMutasi, headersMutasi, '#4F46E5');
    }

    const now = new Date();
    const mutasiId = 'STK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd-HHmmss') + '-' + Math.floor(10 + Math.random() * 90);

    sheetMutasi.appendRow([
      mutasiId,
      formatDateIndo(now),
      formatTimeIndo(now),
      idMenu,
      namaMenu,
      tipeMutasi,
      Number(qtyMutasi) || 0,
      stokSebelum,
      stokSesudah,
      keterangan || '',
      operator || 'Kasir'
    ]);
  } catch (err) {
    Logger.log('Gagal mencatat mutasi stok: ' + err.message);
  }
}

/**
 * Mengambil daftar ID transaksi yang sudah ada di sheet Transaksi.
 * Dipakai untuk mencegah duplikasi saat retry / pemulihan data lokal.
 */
function getTransactionIdSet(sheetTrx) {
  const idSet = new Set();
  if (!sheetTrx) return idSet;

  const lastRow = sheetTrx.getLastRow();
  if (lastRow <= 1) return idSet;

  const values = sheetTrx.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < values.length; i++) {
    const id = String(values[i][0] || '').trim();
    if (id) idSet.add(id);
  }
  return idSet;
}

/**
 * Membuat sidik jari isi baris sheet untuk mendeteksi baris duplikat identik
 * (mis. hasil retry sinkronisasi yang sempat tersimpan dua kali).
 */
function getSheetRowSignature(row) {
  const parts = [];
  for (let i = 0; i < row.length; i++) {
    const v = row[i];
    if (v instanceof Date) {
      parts.push(v.getTime());
    } else {
      parts.push(String(v === null || v === undefined ? '' : v).replace(/^'+/, '').trim());
    }
  }
  return parts.join('|');
}

/**
 * Inti penyimpanan transaksi. Tidak mengembalikan JSON agar bisa dipakai
 * oleh simpan tunggal maupun batch sync.
 * @return {{id: string, duplicate: boolean}}
 */
function saveTransactionRecord(trx, existingIdsSet) {
  if (!trx || !trx.id || !trx.items || trx.items.length === 0) {
    throw new Error('Data transaksi tidak lengkap.');
  }

  const trxId = String(trx.id).trim();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  const sheetDetail = ss.getSheetByName(SHEET_NAMES.DETAIL);
  const sheetMenu = ss.getSheetByName(SHEET_NAMES.MENU);

  if (!sheetTrx || !sheetDetail) {
    throw new Error('Sheet Transaksi atau Detail belum tersedia.');
  }

  // Lock global per eksekusi: mencegah request online dan retry sync menulis
  // ID transaksi yang sama secara bersamaan (penyebab baris duplikat).
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw new Error('Server sedang sibuk menyimpan transaksi. Silakan coba lagi.');
  }

  try {
    // Selalu baca ulang ID di dalam lock agar pemeriksaan idempoten akurat.
    const ids = getTransactionIdSet(sheetTrx);
    if (ids.has(trxId)) {
      return { id: trxId, duplicate: true };
    }
    return writeTransactionRecord_(trx, trxId, ss, sheetTrx, sheetDetail, sheetMenu);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menulis header transaksi + detail + mutasi stok.
 * Selalu dipanggil dari saveTransactionRecord() di dalam ScriptLock.
 */
function writeTransactionRecord_(trx, trxId, ss, sheetTrx, sheetDetail, sheetMenu) {
  const now = new Date();
  const rawTgl = trx.tanggal || formatDateIndo(now);
  const tgl = "'" + String(rawTgl).replace(/^'+/, '');
  const rawJam = trx.jam || formatTimeIndo(now);
  const jam = "'" + String(rawJam).replace(/^'+/, '');

  // 1. Simpan baris header transaksi
  const rowTrx = [
    trxId,
    tgl,
    jam,
    trx.kasir || 'Kasir',
    trx.tipePesanan || 'Dine-in',
    trx.metodeBayar || 'Tunai',
    Number(trx.subtotal) || 0,
    Number(trx.diskon) || 0,
    Number(trx.biayaLain) || 0,
    Number(trx.totalAkhir) || 0,
    Number(trx.uangDiterima) || 0,
    Number(trx.kembalian) || 0,
    trx.statusBayar || 'Lunas',
    trx.statusSync || 'Online',
    trx.catatan || ''
  ];
  sheetTrx.appendRow(rowTrx);
  const headerRow = sheetTrx.getLastRow();

  // 2. Simpan baris rincian detail item secara batch
  const detailRows = [];
  for (let i = 0; i < trx.items.length; i++) {
    const item = trx.items[i];
    const detailId = trxId + '-' + (i + 1);
    detailRows.push([
      detailId,
      trxId,
      item.id || '',
      item.nama || '',
      item.varian || '',
      Number(item.harga) || 0,
      Number(item.qty) || 1,
      Number(item.subtotal) || (Number(item.harga) * Number(item.qty)),
      item.catatan || ''
    ]);
  }

  const detailStartRow = sheetDetail.getLastRow() + 1;
  try {
    if (detailRows.length > 0) {
      sheetDetail.getRange(detailStartRow, 1, detailRows.length, detailRows[0].length).setValues(detailRows);
    }
  } catch (detailErr) {
    // Rollback agar tidak meninggalkan header tanpa rincian saat retry.
    try {
      const detailLastRow = sheetDetail.getLastRow();
      if (detailLastRow >= detailStartRow) {
        sheetDetail.deleteRows(detailStartRow, detailLastRow - detailStartRow + 1);
      }
      sheetTrx.deleteRow(headerRow);
    } catch (rollbackErr) {
      Logger.log('Gagal rollback transaksi parsial ' + trxId + ': ' + rollbackErr.message);
    }
    throw detailErr;
  }

  // 3. Potong stok otomatis di sheet Menu & catat di Mutasi_Stok
  if (sheetMenu && trx.items && trx.items.length > 0) {
    try {
      const menuLastRow = sheetMenu.getLastRow();
      if (menuLastRow > 1) {
        const rawMenuData = sheetMenu.getRange(2, 1, menuLastRow - 1, 8).getValues();
        const mutasiRows = [];
        
        for (let i = 0; i < trx.items.length; i++) {
          const item = trx.items[i];
          const mId = String(item.id || '').trim().toUpperCase();
          const itemQty = Number(item.qty) || 1;

          for (let m = 0; m < rawMenuData.length; m++) {
            const rowMenuId = String(rawMenuData[m][0]).trim().toUpperCase();
            if (rowMenuId === mId) {
              const currentStock = rawMenuData[m][6];
              if (currentStock !== 'Unlimited' && !isNaN(Number(currentStock))) {
                const stokSebelum = Number(currentStock);
                const stokSesudah = Math.max(0, stokSebelum - itemQty);
                // Update nilai di cell sheet Menu
                sheetMenu.getRange(m + 2, 7).setValue(stokSesudah);
                rawMenuData[m][6] = stokSesudah; // Update memori lokal loop

                // Siapkan mutasi
                const mutasiId = 'STK-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd-HHmmss') + '-' + String(i + 1).padStart(2, '0');
                mutasiRows.push([
                  mutasiId,
                  tgl,
                  jam,
                  item.id,
                  `${item.nama} (${item.varian || 'Standar'})`,
                  'PENJUALAN',
                  -itemQty,
                  stokSebelum,
                  stokSesudah,
                  'Transaksi ' + trxId,
                  trx.kasir || 'Kasir'
                ]);
              }
              break;
            }
          }
        }

        if (mutasiRows.length > 0) {
          let sheetMutasi = ss.getSheetByName(SHEET_NAMES.MUTASI);
          if (!sheetMutasi) {
            sheetMutasi = ss.insertSheet(SHEET_NAMES.MUTASI);
            const headersMutasi = [
              'ID_Mutasi', 'Tanggal', 'Jam', 'ID_Menu', 'Nama_Menu', 
              'Tipe_Mutasi', 'Qty_Mutasi', 'Stok_Sebelum', 'Stok_Sesudah', 
              'Keterangan', 'Operator'
            ];
            setupSheetHeader(sheetMutasi, headersMutasi, '#4F46E5');
          }
          const nextRow = sheetMutasi.getLastRow() + 1;
          sheetMutasi.getRange(nextRow, 1, mutasiRows.length, mutasiRows[0].length).setValues(mutasiRows);
        }
      }
    } catch (stockErr) {
      Logger.log('Peringatan pemotongan stok: ' + stockErr.message);
    }
  }

  return { id: trxId, duplicate: false };
}

/**
 * Menyimpan satu transaksi penjualan beserta item detailnya,
 * dan OTOMATIS memotong stok menu di sheet Menu serta mencatat di Mutasi_Stok
 */
function handleSaveTransaction(trx) {
  const result = saveTransactionRecord(trx);
  SpreadsheetApp.flush();

  return createJsonResponse({
    status: 'success',
    message: result.duplicate
      ? 'Transaksi ' + result.id + ' sudah pernah tersimpan (dilewati).'
      : 'Transaksi ' + result.id + ' berhasil disimpan.',
    id: result.id,
    duplicate: !!result.duplicate
  });
}

/**
 * Mengambil seluruh ID transaksi yang sudah ada.
 * Dipakai frontend untuk mencari transaksi lokal yang belum masuk Sheets.
 */
function handleGetTransactionIds() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  const ids = [];

  if (sheetTrx && sheetTrx.getLastRow() > 1) {
    const values = sheetTrx.getRange(2, 1, sheetTrx.getLastRow() - 1, 1).getValues();
    const seen = new Set();
    for (let i = 0; i < values.length; i++) {
      const id = String(values[i][0] || '').trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  }

  return createJsonResponse({
    status: 'success',
    version: API_VERSION,
    data: { ids: ids, count: ids.length }
  });
}

/**
 * Sinkronisasi kumpulan transaksi offline yang tertunda.
 * Mengembalikan ID yang benar-benar tersimpan/gagal agar client hanya
 * menghapus antrean yang sudah terkonfirmasi.
 */
function handleSyncBatchTransactions(items) {
  if (!items || !Array.isArray(items) || items.length === 0) {
    return createJsonResponse({
      status: 'success',
      message: 'Tidak ada item antrean yang perlu disinkronkan.',
      syncedCount: 0,
      duplicateCount: 0,
      failedCount: 0,
      savedIds: [],
      duplicateIds: [],
      failed: []
    });
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  if (!sheetTrx) {
    throw new Error('Sheet Transaksi belum tersedia.');
  }

  const existingIdsSet = getTransactionIdSet(sheetTrx);
  const savedIds = [];
  const duplicateIds = [];
  const failed = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemId = (item && item.id) ? String(item.id) : '';
    try {
      if (item) item.statusSync = 'Offline-Synced';
      const result = saveTransactionRecord(item, existingIdsSet);
      if (result.duplicate) {
        duplicateIds.push(result.id);
      } else {
        savedIds.push(result.id);
      }
    } catch (e) {
      Logger.log('Gagal sync item ' + itemId + ': ' + e.message);
      failed.push({ id: itemId, error: e.message || 'Gagal menyimpan transaksi.' });
    }
  }

  SpreadsheetApp.flush();

  return createJsonResponse({
    status: 'success',
    message: savedIds.length + ' transaksi tersimpan, ' +
      duplicateIds.length + ' duplikat dilewati, ' +
      failed.length + ' gagal.',
    syncedCount: savedIds.length,
    duplicateCount: duplicateIds.length,
    failedCount: failed.length,
    savedIds: savedIds,
    duplicateIds: duplicateIds,
    failed: failed
  });
}

/**
 * Mengambil ringkasan rekapan penjualan (harian / custom / all-time)
 */
function handleGetReports(dateFilter) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const isAll = (!dateFilter || dateFilter === 'all');
  const now = new Date();
  const todayStr = getTodayFormatted();
  const todayIso = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy-MM-dd');
  const cleanFilter = String(dateFilter || '').replace(/^'+/, '').trim();

  // Filter tanggal aplikasi selalu dikirim sebagai DD/MM/YYYY.
  // Normalisasi ke ISO agar perbandingan tidak ambigu. JANGAN membandingkan
  // versi "swap" DD/MM <-> MM/DD: untuk tanggal 1-12 kedua format valid dan
  // membuat data tanggal lain ikut tampil (mis. rekap 11/12 menarik data 12/11).
  const filterIso = isAll ? '' : toIsoDateStr(cleanFilter);
  const isTodayQuery = (!isAll && filterIso === todayIso);
  let labelPeriode = isAll
    ? 'Semua Penjualan (All-Time)'
    : (isoToDisplayDate(filterIso) || cleanFilter);
  if (isTodayQuery) {
    labelPeriode = `Hari Ini (${todayStr})`;
  }

  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  const sheetDetail = ss.getSheetByName(SHEET_NAMES.DETAIL);

  if (!sheetTrx) {
    return createJsonResponse({ status: 'success', data: getEmptyReport(labelPeriode) });
  }

  const lastRow = sheetTrx.getLastRow();
  if (lastRow <= 1) {
    return createJsonResponse({ status: 'success', data: getEmptyReport(labelPeriode) });
  }

  const rawTrx = sheetTrx.getRange(2, 1, lastRow - 1, 15).getValues();
  
  let totalOmzet = 0;
  let totalTransaksi = 0;
  let totalTunai = 0;
  let totalQris = 0;
  let totalTransfer = 0;
  const listTrx = [];
  const seenTrxSignatures = new Set();
  const duplicateTrxIds = new Set();

  for (let i = 0; i < rawTrx.length; i++) {
    const row = rawTrx[i];
    const trxId = String(row[0] || '').trim();
    let idDate = '';
    let idIso = '';
    const idMatch = trxId.match(/(?:TRF|TRX|INV)-?(\d{4})(\d{2})(\d{2})/i);
    if (idMatch) {
      idDate = `${idMatch[3]}/${idMatch[2]}/${idMatch[1]}`;
      idIso = `${idMatch[1]}-${idMatch[2]}-${idMatch[3]}`;
    }
    let tgl = row[1];
    if (tgl instanceof Date) {
      tgl = formatDateIndo(tgl);
    } else {
      tgl = String(tgl || '').replace(/^'+/, '').trim();
    }

    const actualDate = idDate || tgl;
    // ID transaksi (TRF-YYYYMMDD) adalah sumber tanggal paling akurat.
    // Kolom Tanggal hanya dipakai bila ID tidak menyimpan tanggal.
    const rowIso = idIso || toIsoDateStr(tgl);

    let jamClean = '';
    if (row[2] instanceof Date) {
      jamClean = formatTimeIndo(row[2]);
    } else {
      const rawJamStr = String(row[2] || '').replace(/^'+/, '').trim();
      const timeMatch = rawJamStr.match(/(\d{2}:\d{2}(?::\d{2})?)/);
      jamClean = timeMatch ? timeMatch[1] : rawJamStr;
    }

    // Cocokkan tanggal hanya secara eksplisit (ISO), tanpa toleransi swap.
    const isMatched = isAll || (!!filterIso && rowIso === filterIso);

    if (isMatched) {
      // Abaikan baris duplikat identik (mis. retry sinkronisasi lama) agar
      // omzet dan jumlah transaksi tidak terhitung dua kali.
      const rowSignature = getSheetRowSignature(row);
      if (seenTrxSignatures.has(rowSignature)) {
        duplicateTrxIds.add(trxId);
        continue;
      }
      seenTrxSignatures.add(rowSignature);

      const totalAkhir = Number(row[9]) || 0;
      const metode = String(row[5]).trim().toLowerCase();

      totalOmzet += totalAkhir;
      totalTransaksi++;

      if (metode === 'tunai' || metode === 'cash') {
        totalTunai += totalAkhir;
      } else if (metode === 'qris') {
        totalQris += totalAkhir;
      } else {
        totalTransfer += totalAkhir;
      }

      listTrx.push({
        id: String(row[0]),
        tanggal: actualDate,
        jam: jamClean,
        kasir: String(row[3]),
        tipe: String(row[4]),
        metode: String(row[5]),
        total: totalAkhir,
        status: String(row[12])
      });
    }
  }

  // Agregasi item menu terjual dari sheet Detail
  const itemCounts = {};
  if (sheetDetail && sheetDetail.getLastRow() > 1) {
    const rawDetail = sheetDetail.getRange(2, 1, sheetDetail.getLastRow() - 1, 9).getValues();
    const validTrxIds = new Set(listTrx.map(t => t.id));
    const seenDuplicateDetailSignatures = new Set();

    for (let j = 0; j < rawDetail.length; j++) {
      const dRow = rawDetail[j];
      const trxId = String(dRow[1]);
      if (validTrxIds.has(trxId)) {
        // Hanya untuk ID yang transaksinya terdeteksi duplikat: lewati
        // baris detail yang isinya identik dengan baris sebelumnya.
        if (duplicateTrxIds.has(trxId)) {
          const detailSignature = getSheetRowSignature(dRow);
          if (seenDuplicateDetailSignatures.has(detailSignature)) continue;
          seenDuplicateDetailSignatures.add(detailSignature);
        }

        const nama = String(dRow[3]) + (dRow[4] ? ' (' + dRow[4] + ')' : '');
        const qty = Number(dRow[6]) || 0;
        const subtotal = Number(dRow[7]) || 0;

        if (!itemCounts[nama]) {
          itemCounts[nama] = { nama: nama, qty: 0, omzet: 0 };
        }
        itemCounts[nama].qty += qty;
        itemCounts[nama].omzet += subtotal;
      }
    }
  }

  const itemsTerjual = Object.values(itemCounts).sort((a, b) => b.qty - a.qty);

  return createJsonResponse({
    status: 'success',
    data: {
      tanggal: labelPeriode,
      filter: dateFilter,
      totalOmzet: totalOmzet,
      totalTransaksi: totalTransaksi,
      metode: {
        tunai: totalTunai,
        qris: totalQris,
        transfer: totalTransfer
      },
      itemsTerjual: itemsTerjual,
      transaksiTerbaru: listTrx.reverse().slice(0, 20)
    }
  });
}

/**
 * Normalisasi format tanggal apapun menjadi YYYY-MM-DD
 */
function toIsoDateStr(val, trxId) {
  if (trxId) {
    const idMatch = String(trxId).match(/(?:TRF|TRX|INV)-?(\d{4})(\d{2})(\d{2})/i);
    if (idMatch) {
      return idMatch[1] + '-' + idMatch[2] + '-' + idMatch[3];
    }
  }
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  const cleanStr = String(val).replace(/^'+/, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanStr)) {
    return cleanStr;
  }
  const dmyMatch = cleanStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    const d = ('0' + dmyMatch[1]).slice(-2);
    const m = ('0' + dmyMatch[2]).slice(-2);
    const y = dmyMatch[3];
    return y + '-' + m + '-' + d;
  }
  return cleanStr;
}

/**
 * Format string tanggal YYYY-MM-DD ke format tampilan Indonesia DD/MM/YYYY
 */
function isoToDisplayDate(isoStr) {
  if (!isoStr) return '';
  const match = String(isoStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return match[3] + '/' + match[2] + '/' + match[1];
  }
  return isoStr;
}

/**
 * Endpoint Pengambilan Data Laporan Komprehensif untuk Ekspor Excel (.xlsx)
 * Mendukung filter: today, yesterday, last_7_days, this_month, last_month, custom, range, all
 */
function handleGetExportReport(params) {
  params = params || {};
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  const sheetDetail = ss.getSheetByName(SHEET_NAMES.DETAIL);
  const sheetMenu = ss.getSheetByName(SHEET_NAMES.MENU);

  const now = new Date();
  const todayIso = Utilities.formatDate(now, 'Asia/Jakarta', 'yyyy-MM-dd');
  const generatedTimestamp = Utilities.formatDate(now, 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss') + ' WIB';

  let period = (params.period || params.filter || '').toString().trim().toLowerCase();
  let customDate = (params.date || params.customDate || '').toString().trim();
  let startDate = (params.startDate || params.start || '').toString().trim();
  let endDate = (params.endDate || params.end || '').toString().trim();

  // Tentukan batas tanggal ISO (startIso & endIso)
  let startIso = '';
  let endIso = '';
  let labelPeriode = '';

  if (period === 'all' || period === 'semua') {
    labelPeriode = 'Semua Penjualan (All-Time)';
  } else if (period === 'yesterday' || period === 'kemarin') {
    const yDate = new Date(now.getTime() - 86400000);
    const yIso = Utilities.formatDate(yDate, 'Asia/Jakarta', 'yyyy-MM-dd');
    startIso = yIso;
    endIso = yIso;
    labelPeriode = 'Kemarin (' + isoToDisplayDate(yIso) + ')';
  } else if (period === 'last_7_days' || period === '7days' || period === 'seminggu') {
    const pastDate = new Date(now.getTime() - 6 * 86400000);
    startIso = Utilities.formatDate(pastDate, 'Asia/Jakarta', 'yyyy-MM-dd');
    endIso = todayIso;
    labelPeriode = '7 Hari Terakhir (' + isoToDisplayDate(startIso) + ' - ' + isoToDisplayDate(endIso) + ')';
  } else if (period === 'this_month' || period === 'bulan_ini') {
    const ym = todayIso.substring(0, 7);
    startIso = ym + '-01';
    endIso = ym + '-31';
    labelPeriode = 'Bulan Ini (' + ym + ')';
  } else if (period === 'last_month' || period === 'bulan_lalu') {
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastYm = Utilities.formatDate(prevMonthDate, 'Asia/Jakarta', 'yyyy-MM');
    startIso = lastYm + '-01';
    endIso = lastYm + '-31';
    labelPeriode = 'Bulan Lalu (' + lastYm + ')';
  } else if (startDate && endDate) {
    startIso = toIsoDateStr(startDate);
    endIso = toIsoDateStr(endDate);
    labelPeriode = 'Rentang (' + isoToDisplayDate(startIso) + ' s/d ' + isoToDisplayDate(endIso) + ')';
  } else if (customDate) {
    const cIso = toIsoDateStr(customDate);
    startIso = cIso;
    endIso = cIso;
    labelPeriode = (cIso === todayIso) ? ('Hari Ini (' + isoToDisplayDate(cIso) + ')') : ('Tanggal ' + isoToDisplayDate(cIso));
  } else {
    // Default: Hari ini
    startIso = todayIso;
    endIso = todayIso;
    labelPeriode = 'Hari Ini (' + isoToDisplayDate(todayIso) + ')';
  }

  // Siapkan map kategori menu
  const menuCategoryMap = {};
  if (sheetMenu && sheetMenu.getLastRow() > 1) {
    const rawMenu = sheetMenu.getRange(2, 1, sheetMenu.getLastRow() - 1, 4).getValues();
    for (let m = 0; m < rawMenu.length; m++) {
      const mId = String(rawMenu[m][0] || '').trim();
      const mKat = String(rawMenu[m][1] || '').trim();
      const mNama = String(rawMenu[m][2] || '').trim();
      if (mId && mKat) menuCategoryMap[mId] = mKat;
      if (mNama && mKat) menuCategoryMap[mNama.toLowerCase()] = mKat;
    }
  }

  // Jika sheet transaksi kosong
  if (!sheetTrx || sheetTrx.getLastRow() <= 1) {
    return createJsonResponse({
      status: 'success',
      data: {
        periode: { label: labelPeriode, filter: period, startDate: startIso, endDate: endIso, generatedAt: generatedTimestamp },
        summary: {
          totalOmzetKotor: 0, totalDiskon: 0, totalBiayaLain: 0, totalOmzet: 0, totalTransaksi: 0,
          totalQtyItem: 0, rataRataTransaksi: 0,
          metode: {
            tunai: { label: 'Tunai (Cash di Laci)', count: 0, total: 0 },
            qris: { label: 'Non-Tunai QRIS', count: 0, total: 0 },
            transfer: { label: 'Transfer Bank', count: 0, total: 0 }
          },
          tipePesanan: {}
        },
        itemsTerjual: [],
        transaksi: [],
        detailItem: []
      }
    });
  }

  const rawTrx = sheetTrx.getRange(2, 1, sheetTrx.getLastRow() - 1, 15).getValues();
  const matchedTrxList = [];
  const validTrxIds = new Set();

  let totalOmzetKotor = 0;
  let totalDiskon = 0;
  let totalBiayaLain = 0;
  let totalOmzet = 0;
  let totalTransaksi = 0;

  const paymentBreakdown = {
    tunai: { label: 'Tunai (Cash di Laci)', count: 0, total: 0 },
    qris: { label: 'Non-Tunai QRIS', count: 0, total: 0 },
    transfer: { label: 'Transfer Bank', count: 0, total: 0 }
  };

  const orderTypeBreakdown = {};
  const seenTrxSignatures = new Set();
  const duplicateTrxIds = new Set();

  for (let i = 0; i < rawTrx.length; i++) {
    const row = rawTrx[i];
    const trxId = String(row[0] || '').trim();
    if (!trxId) continue;

    const rowDateIso = toIsoDateStr(row[1], trxId);

    // Cek kecocokan filter rentang tanggal
    let isMatch = false;
    if (!startIso && !endIso) {
      isMatch = true; // All
    } else if (startIso && endIso) {
      isMatch = (rowDateIso >= startIso && rowDateIso <= endIso);
    } else if (startIso) {
      isMatch = (rowDateIso >= startIso);
    }

    if (isMatch) {
      // Abaikan baris duplikat identik agar omzet ekspor tidak dobel.
      const rowSignature = getSheetRowSignature(row);
      if (seenTrxSignatures.has(rowSignature)) {
        duplicateTrxIds.add(trxId);
        continue;
      }
      seenTrxSignatures.add(rowSignature);

      validTrxIds.add(trxId);
      totalTransaksi++;

      let displayDate = isoToDisplayDate(rowDateIso);
      let jamClean = '';
      if (row[2] instanceof Date) {
        jamClean = formatTimeIndo(row[2]);
      } else {
        const rawJamStr = String(row[2] || '').replace(/^'+/, '').trim();
        const timeMatch = rawJamStr.match(/(\d{2}:\d{2}(?::\d{2})?)/);
        jamClean = timeMatch ? timeMatch[1] : rawJamStr;
      }

      const subtotal = Number(row[6]) || 0;
      const diskon = Number(row[7]) || 0;
      const biayaLain = Number(row[8]) || 0;
      const totalAkhir = Number(row[9]) || 0;
      const uangDiterima = Number(row[10]) || 0;
      const kembalian = Number(row[11]) || 0;
      const kasir = String(row[3] || 'Kasir');
      const tipePesanan = String(row[4] || 'Dine-in');
      const metodeBayar = String(row[5] || 'Tunai');
      const statusBayar = String(row[12] || 'Lunas');
      const statusSync = String(row[13] || 'Online');
      const catatan = String(row[14] || '');

      totalOmzetKotor += subtotal;
      totalDiskon += diskon;
      totalBiayaLain += biayaLain;
      totalOmzet += totalAkhir;

      const metLower = metodeBayar.toLowerCase();
      if (metLower === 'tunai' || metLower === 'cash') {
        paymentBreakdown.tunai.count++;
        paymentBreakdown.tunai.total += totalAkhir;
      } else if (metLower === 'qris') {
        paymentBreakdown.qris.count++;
        paymentBreakdown.qris.total += totalAkhir;
      } else {
        paymentBreakdown.transfer.count++;
        paymentBreakdown.transfer.total += totalAkhir;
      }

      const tipeKey = tipePesanan || 'Lainnya';
      if (!orderTypeBreakdown[tipeKey]) {
        orderTypeBreakdown[tipeKey] = { label: tipeKey, count: 0, total: 0 };
      }
      orderTypeBreakdown[tipeKey].count++;
      orderTypeBreakdown[tipeKey].total += totalAkhir;

      matchedTrxList.push({
        id: trxId,
        tanggal: displayDate,
        tanggalIso: rowDateIso,
        jam: jamClean,
        kasir: kasir,
        tipePesanan: tipePesanan,
        metodeBayar: metodeBayar,
        subtotal: subtotal,
        diskon: diskon,
        biayaLain: biayaLain,
        totalAkhir: totalAkhir,
        uangDiterima: uangDiterima,
        kembalian: kembalian,
        statusBayar: statusBayar,
        statusSync: statusSync,
        catatan: catatan,
        totalItem: 0,
        ringkasanPesanan: ''
      });
    }
  }

  // Baca sheet Detail Transaksi untuk transaksi yang cocok
  const matchedDetailList = [];
  const itemSummaryMap = {};
  const trxItemNotes = {};
  const trxItemCountMap = {};
  let totalQtyItem = 0;

  if (sheetDetail && sheetDetail.getLastRow() > 1 && validTrxIds.size > 0) {
    const rawDetail = sheetDetail.getRange(2, 1, sheetDetail.getLastRow() - 1, 9).getValues();
    const trxMetaMap = {};
    for (let t = 0; t < matchedTrxList.length; t++) {
      trxMetaMap[matchedTrxList[t].id] = matchedTrxList[t];
    }
    const seenDuplicateDetailSignatures = new Set();

    for (let d = 0; d < rawDetail.length; d++) {
      const dRow = rawDetail[d];
      const tId = String(dRow[1] || '').trim();
      if (validTrxIds.has(tId)) {
        // Lewati detail duplikat untuk ID transaksi yang terdeteksi dobel.
        if (duplicateTrxIds.has(tId)) {
          const detailSignature = getSheetRowSignature(dRow);
          if (seenDuplicateDetailSignatures.has(detailSignature)) continue;
          seenDuplicateDetailSignatures.add(detailSignature);
        }

        const detailId = String(dRow[0] || (tId + '-' + (d + 1)));
        const menuId = String(dRow[2] || '');
        const namaMenu = String(dRow[3] || '');
        const varian = String(dRow[4] || '');
        const hargaSatuan = Number(dRow[5]) || 0;
        const qty = Number(dRow[6]) || 0;
        const subtotalItem = Number(dRow[7]) || (hargaSatuan * qty);
        const catatanItem = String(dRow[8] || '');

        const meta = trxMetaMap[tId] || {};
        const kategori = menuCategoryMap[menuId] || menuCategoryMap[namaMenu.toLowerCase()] || 'Menu';

        totalQtyItem += qty;

        matchedDetailList.push({
          idDetail: detailId,
          idTransaksi: tId,
          tanggal: meta.tanggal || '',
          jam: meta.jam || '',
          kasir: meta.kasir || '',
          tipePesanan: meta.tipePesanan || '',
          kategori: kategori,
          namaMenu: namaMenu,
          varian: varian,
          hargaSatuan: hargaSatuan,
          qty: qty,
          subtotal: subtotalItem,
          catatan: catatanItem
        });

        const groupKey = namaMenu + '||' + varian;
        if (!itemSummaryMap[groupKey]) {
          itemSummaryMap[groupKey] = {
            kategori: kategori,
            namaMenu: namaMenu,
            varian: varian,
            hargaSatuan: hargaSatuan,
            qty: 0,
            omzet: 0
          };
        }
        itemSummaryMap[groupKey].qty += qty;
        itemSummaryMap[groupKey].omzet += subtotalItem;

        if (!trxItemNotes[tId]) trxItemNotes[tId] = [];
        trxItemNotes[tId].push(qty + 'x ' + namaMenu + (varian ? ' (' + varian + ')' : ''));
        trxItemCountMap[tId] = (trxItemCountMap[tId] || 0) + qty;
      }
    }
  }

  for (let k = 0; k < matchedTrxList.length; k++) {
    const tx = matchedTrxList[k];
    tx.totalItem = trxItemCountMap[tx.id] || 0;
    tx.ringkasanPesanan = (trxItemNotes[tx.id] || []).join('; ');
  }

  const itemsTerjual = Object.values(itemSummaryMap).sort(function(a, b) {
    return b.qty - a.qty;
  });

  for (let s = 0; s < itemsTerjual.length; s++) {
    const itm = itemsTerjual[s];
    const pct = totalOmzet > 0 ? ((itm.omzet / totalOmzet) * 100).toFixed(2) + '%' : '0.00%';
    itm.kontribusiPersen = pct;
  }

  const aov = totalTransaksi > 0 ? Math.round(totalOmzet / totalTransaksi) : 0;

  return createJsonResponse({
    status: 'success',
    data: {
      periode: {
        label: labelPeriode,
        filter: period || 'today',
        startDate: startIso,
        endDate: endIso,
        generatedAt: generatedTimestamp
      },
      summary: {
        totalOmzetKotor: totalOmzetKotor,
        totalDiskon: totalDiskon,
        totalBiayaLain: totalBiayaLain,
        totalOmzet: totalOmzet,
        totalTransaksi: totalTransaksi,
        totalQtyItem: totalQtyItem,
        rataRataTransaksi: aov,
        metode: paymentBreakdown,
        tipePesanan: orderTypeBreakdown
      },
      itemsTerjual: itemsTerjual,
      transaksi: matchedTrxList,
      detailItem: matchedDetailList
    }
  });
}

/**
 * Mencatat pengeluaran operasional
 */
function handleSaveExpense(data) {
  if (!data || !data.nominal) {
    throw new Error('Data pengeluaran tidak valid.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.PENGELUARAN);
  if (!sheet) {
    throw new Error('Sheet Pengeluaran belum dibuat.');
  }

  const now = new Date();
  const expId = 'EXP-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd-HHmmss');
  
  sheet.appendRow([
    expId,
    formatDateIndo(now),
    formatTimeIndo(now),
    data.kategori || 'Bahan Baku',
    Number(data.nominal) || 0,
    data.keterangan || '',
    data.dicatatOleh || 'Kasir'
  ]);

  SpreadsheetApp.flush();

  return createJsonResponse({
    status: 'success',
    message: 'Pengeluaran sebesar Rp' + Number(data.nominal).toLocaleString('id-ID') + ' berhasil dicatat.'
  });
}

/**
 * Format tanggal Indonesia: DD/MM/YYYY
 */
function formatDateIndo(date) {
  return Utilities.formatDate(date, 'Asia/Jakarta', 'dd/MM/yyyy');
}

/**
 * Format jam Indonesia: HH:mm:ss
 */
function formatTimeIndo(date) {
  return Utilities.formatDate(date, 'Asia/Jakarta', 'HH:mm:ss');
}

function getTodayFormatted() {
  return formatDateIndo(new Date());
}

function getEmptyReport(date) {
  return {
    tanggal: date,
    totalOmzet: 0,
    totalTransaksi: 0,
    metode: { tunai: 0, qris: 0, transfer: 0 },
    itemsTerjual: [],
    transaksiTerbaru: []
  };
}

/**
 * @deprecated Jangan dipakai untuk pencocokan tanggal rekap.
 * Membalik DD/MM <-> MM/DD membuat tanggal 1-12 saling tertukar
 * (mis. 11/12 dianggap sama dengan 12/11). Gunakan ID transaksi (YYYYMMDD).
 */
function swapDayMonthStr(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const parts = dateStr.trim().replace(/^'+/, '').split('/');
  if (parts.length !== 3) return dateStr;
  const d = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const y = parts[2];
  if (d >= 1 && d <= 12 && m >= 1 && m <= 12) {
    const pad = function(n) { return n < 10 ? '0' + n : '' + n; };
    return pad(m) + '/' + pad(d) + '/' + y;
  }
  return dateStr;
}

/**
 * FUNGSI PERBAIKAN: Menormalkan format tanggal di Sheet Transaksi
 * Mengonversi tanggal ke format teks murni 'DD/MM/YYYY agar tidak lagi terbalik locale
 */
function repairTransactionDates() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  if (!sheetTrx) return { status: 'error', message: 'Sheet Transaksi tidak ditemukan' };
  
  const lastRow = sheetTrx.getLastRow();
  if (lastRow <= 1) return { status: 'success', message: 'Tidak ada baris transaksi', updated: 0 };
  
  sheetTrx.getRange(2, 2, lastRow - 1, 2).setNumberFormat('@');
  const values = sheetTrx.getRange(2, 1, lastRow - 1, 3).getValues();
  let updatedCount = 0;
  
  for (let i = 0; i < values.length; i++) {
    const trxId = String(values[i][0] || '').trim();
    const idMatch = trxId.match(/(?:TRF|TRX|INV)-?(\d{4})(\d{2})(\d{2})/i);
    if (idMatch) {
      const correctDate = "'" + idMatch[3] + '/' + idMatch[2] + '/' + idMatch[1];
      const rowIdx = i + 2;
      sheetTrx.getRange(rowIdx, 2).setValue(correctDate);
      
      let rawJam = values[i][2];
      if (rawJam instanceof Date) {
        sheetTrx.getRange(rowIdx, 3).setValue("'" + formatTimeIndo(rawJam));
      } else if (rawJam && typeof rawJam === 'string' && rawJam.includes('GMT')) {
        const timeMatch = rawJam.match(/(\d{2}:\d{2}(?::\d{2})?)/);
        if (timeMatch) {
          sheetTrx.getRange(rowIdx, 3).setValue("'" + timeMatch[1]);
        }
      }
      updatedCount++;
    }
  }
  return { status: 'success', message: 'Berhasil menormalkan tanggal ' + updatedCount + ' transaksi.', updated: updatedCount };
}

/**
 * Membersihkan baris transaksi duplikat identik (hasil retry sinkronisasi lama).
 * Aman: hanya menghapus salinan yang isinya persis sama. Transaksi berbeda
 * yang kebetulan memakai ID sama (bentrok ID) TIDAK dihapus.
 * Jalankan dari menu "POS Teras Foodies" atau editor Apps Script.
 */
function removeDuplicateTransactions() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetTrx = ss.getSheetByName(SHEET_NAMES.TRANSAKSI);
  const sheetDetail = ss.getSheetByName(SHEET_NAMES.DETAIL);

  if (!sheetTrx || sheetTrx.getLastRow() <= 1) {
    ui.alert('Tidak ada data transaksi untuk diperiksa.');
    return;
  }

  const preview = buildDuplicateCleanupPlan_(ss, sheetTrx, sheetDetail);
  if (preview.trxRows.length === 0) {
    ui.alert('Tidak ada baris transaksi duplikat yang perlu dihapus.');
    return;
  }

  const collisionNote = preview.collisionIds.length > 0
    ? '\n\nCatatan: ' + preview.collisionIds.length + ' ID dipakai oleh transaksi berbeda (bentrok ID, bukan duplikat) dan TIDAK dihapus:\n' + preview.collisionIds.join(', ')
    : '';

  const answer = ui.alert(
    'Bersihkan Transaksi Duplikat',
    'Ditemukan ' + preview.trxRows.length + ' baris transaksi duplikat senilai Rp' +
      preview.duplicateOmzet.toLocaleString('id-ID') + ' dan ' +
      preview.detailRows.length + ' baris detail duplikat.\n\n' +
      'Salinan pertama dipertahankan, hanya baris berlebih yang dihapus.' + collisionNote +
      '\n\nLanjutkan?',
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return;

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    ui.alert('Gagal mendapatkan lock. Coba lagi beberapa saat.');
    return;
  }

  try {
    // Hitung ulang tepat sebelum menghapus agar nomor baris tetap valid.
    const plan = buildDuplicateCleanupPlan_(ss, sheetTrx, sheetDetail);
    plan.trxRows.slice().sort(function (a, b) { return b - a; }).forEach(function (rowNum) {
      sheetTrx.deleteRow(rowNum);
    });
    if (sheetDetail) {
      plan.detailRows.slice().sort(function (a, b) { return b - a; }).forEach(function (rowNum) {
        sheetDetail.deleteRow(rowNum);
      });
    }
    SpreadsheetApp.flush();
    ui.alert('Selesai. ' + plan.trxRows.length + ' transaksi dan ' + plan.detailRows.length + ' detail duplikat dihapus.');
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyusun rencana pembersihan duplikat tanpa mengubah data.
 */
function buildDuplicateCleanupPlan_(ss, sheetTrx, sheetDetail) {
  const lastTrxRow = sheetTrx.getLastRow();
  const trxValues = lastTrxRow > 1 ? sheetTrx.getRange(2, 1, lastTrxRow - 1, 15).getValues() : [];

  const seen = new Set();
  const trxRows = [];
  const duplicateIds = new Set();
  const signaturesById = {};

  for (let i = 0; i < trxValues.length; i++) {
    const row = trxValues[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;

    const signature = getSheetRowSignature(row);
    if (!signaturesById[id]) signaturesById[id] = new Set();
    signaturesById[id].add(signature);

    if (seen.has(signature)) {
      trxRows.push(i + 2);
      duplicateIds.add(id);
    } else {
      seen.add(signature);
    }
  }

  const collisionIds = Object.keys(signaturesById).filter(function (id) {
    return signaturesById[id].size > 1;
  });

  const detailRows = [];
  if (sheetDetail && sheetDetail.getLastRow() > 1 && duplicateIds.size > 0) {
    const lastDetailRow = sheetDetail.getLastRow();
    const detailValues = sheetDetail.getRange(2, 1, lastDetailRow - 1, 9).getValues();
    const seenDetail = new Set();

    for (let d = 0; d < detailValues.length; d++) {
      const dRow = detailValues[d];
      const trxId = String(dRow[1] || '').trim();
      if (!duplicateIds.has(trxId)) continue;

      const signature = getSheetRowSignature(dRow);
      if (seenDetail.has(signature)) {
        detailRows.push(d + 2);
      } else {
        seenDetail.add(signature);
      }
    }
  }

  let duplicateOmzet = 0;
  for (let r = 0; r < trxRows.length; r++) {
    duplicateOmzet += Number(trxValues[trxRows[r] - 2][9]) || 0;
  }

  return {
    trxRows: trxRows,
    detailRows: detailRows,
    duplicateIds: Array.from(duplicateIds),
    collisionIds: collisionIds,
    duplicateOmzet: duplicateOmzet
  };
}

/**
 * FUNGSI HELPER: Tambah Menu Otomatis via Apps Script Editor
 * Jalankan fungsi ini langsung dari editor Apps Script (pilih fungsi lalu klik Run)
 */
function tambahMenuChocolatos() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.MENU);
  if (!sheet) {
    throw new Error('Sheet Menu tidak ditemukan.');
  }

  // Cek apakah MNU-027 sudah ada agar tidak duplikat
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === 'MNU-027' || String(data[i][2]).toLowerCase() === 'es chocolatos') {
      Logger.log('Menu Es Chocolatos sudah ada di baris ke-' + (i + 1));
      return 'Menu sudah ada';
    }
  }

  // Data: ID_Menu, Kategori, Nama_Menu, Varian, Harga_Jual, Harga_Modal, Stok_Tersedia, Status_Aktif, Gambar_URL, Keterangan
  const itemBaru = [
    'MNU-027',
    'Minuman',
    'Es Chocolatos',
    'Gelas',
    5000,
    2500,
    999,
    'Aktif',
    '',
    'Es cokelat chocolatos lezat dingin segar'
  ];

  sheet.appendRow(itemBaru);
  Logger.log('Sukses! Menu Es Chocolatos berhasil ditambahkan ke sheet Menu.');
  return 'Sukses ditambahkan';
}

/**
 * Membentuk respon JSON dengan header CORS agar bisa dipanggil dari PWA
 */
function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
