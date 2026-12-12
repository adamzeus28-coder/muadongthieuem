/* =====================================================================
   Kim99 - Baccarat Pro  (toàn bộ logic bóc từ site gốc)
   API: https://bcrsexy.onrender.com/api/baccarat
   ===================================================================== */

// ---------------------------------------------------------------------
// 0. THÔNG BÁO (chỉ lưu preference trên browser này)
// ---------------------------------------------------------------------
const announcement = document.getElementById('announcement');
let hiddenUntil = 0;
try { hiddenUntil = Number(localStorage.getItem('kim99-announcement-hidden-until')) || 0; } catch {}
if (Date.now() >= hiddenUntil) announcement.showModal();
document.getElementById('announcement-close').addEventListener('click', () => announcement.close());
document.getElementById('announcement-snooze').addEventListener('click', () => {
    try { localStorage.setItem('kim99-announcement-hidden-until', String(Date.now() + 60 * 60 * 1000)); } catch {}
    announcement.close();
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

// ==========================================
// 1. HIỆU ỨNG TUYẾT RƠI
// ==========================================
function createSnow() {
    const container = document.getElementById('snow-container');
    if (!container) return;
    const snowflake = document.createElement('div');
    snowflake.classList.add('snowflake');
    snowflake.style.left = Math.random() * 100 + 'vw';
    snowflake.style.animationDuration = Math.random() * 2 + 1.5 + 's';
    snowflake.style.opacity = (Math.random() * 0.14 + 0.06).toFixed(2);
    const size = Math.random() * 3 + 3;
    snowflake.style.width = size + 'px';
    snowflake.style.height = size + 'px';
    container.appendChild(snowflake);
    setTimeout(() => { snowflake.remove(); }, 4000);
}
setInterval(createSnow, 50);

// ==========================================
// 2. CẤU HÌNH API & BIẾN TOÀN CỤC
// ==========================================
const API_URL = 'https://bcrsexy.onrender.com/api/baccarat';
let allData = [];
let currentTable = null;
let predictionHistory = [];

// ==========================================
// 3. GỌI API & RENDER BÀN
// ==========================================
async function fetchData() {
    try {
        const res = await fetch(API_URL);
        const json = await res.json();
        if (json.success && json.data) {
            allData = json.data;
            populateTables();
            processPredictions();
        }
    } catch (e) {
        document.getElementById('predResult').innerText = 'LỖI API';
    }
}

function populateTables() {
    const select = document.getElementById('tableSelect');
    const currentVal = select.value;
    select.innerHTML = '';

    if (allData.length === 0) {
        select.innerHTML = '<option value="">Không có dữ liệu</option>';
        return;
    }

    allData.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.table;
        opt.innerText = 'Bàn ' + item.table;
        select.appendChild(opt);
    });

    if (currentVal && allData.find(x => x.table === currentVal)) {
        select.value = currentVal;
    } else {
        select.value = allData[0].table;
    }

    changeTable();
}

function changeTable() {
    const table = document.getElementById('tableSelect').value;
    if (!table) return;
    currentTable = allData.find(x => x.table === table);
    const nameEl = document.getElementById('tableName');
    if (nameEl) nameEl.innerText = 'BÀN ' + table;
    renderTable();
    renderHistory();
}

// ==========================================
// 4. THUẬT TOÁN DỰ ĐOÁN (MARKOV BẬC 1)
// ==========================================
function analyzeMarkov(results) {
    if (!results || results.length < 5) return { pred: '?', cls: 'wait', conf: 0 };
    const arr = results.split('');

    let bAfterB = 0, pAfterB = 0, tAfterB = 0;
    let bAfterP = 0, pAfterP = 0, tAfterP = 0;

    for (let i = 0; i < arr.length - 1; i++) {
        const curr = arr[i];
        const next = arr[i + 1];
        if (curr === 'B') {
            if (next === 'B') bAfterB++;
            if (next === 'P') pAfterB++;
            if (next === 'T') tAfterB++;
        } else if (curr === 'P') {
            if (next === 'B') bAfterP++;
            if (next === 'P') pAfterP++;
            if (next === 'T') tAfterP++;
        }
    }

    const last = arr[arr.length - 1];
    let pB = 0.33, pP = 0.33, pT = 0.33;

    if (last === 'B') {
        const total = bAfterB + pAfterB + tAfterB;
        if (total > 0) { pB = bAfterB / total; pP = pAfterB / total; pT = tAfterB / total; }
    } else if (last === 'P') {
        const total = bAfterP + pAfterP + tAfterP;
        if (total > 0) { pB = bAfterP / total; pP = pAfterP / total; pT = tAfterP / total; }
    }

    let maxP = Math.max(pB, pP, pT);
    let predRaw = '?';
    let predText = '?';
    let cls = 'wait';

    if (maxP === pB) { predRaw = 'B'; predText = 'CÁI'; cls = 'cai'; }
    else if (maxP === pP) { predRaw = 'P'; predText = 'CON'; cls = 'con'; }
    else { predRaw = 'T'; predText = 'HÒA'; cls = 'tie'; }

    let conf = Math.round(maxP * 100);
    if (conf < 40) conf = 40;
    if (conf > 95) conf = 95;

    return { pred: predText, cls: cls, conf: conf, raw: predRaw };
}

function renderTable() {
    if (!currentTable) return;

    const predData = analyzeMarkov(currentTable.result);

    const predEl = document.getElementById('predResult');
    predEl.innerText = predData.pred;
    predEl.className = 'pred-result ' + (predData.cls || 'wait');

    document.getElementById('confText').innerText = predData.conf > 0 ? `Độ tin cậy: ${predData.conf}%` : '';

    paintPip(predData);

    const roadContainer = document.getElementById('roadContainer');
    roadContainer.innerHTML = '';
    const recentArr = currentTable.result.split('').slice(-30);

    recentArr.forEach((c, i) => {
        const dot = document.createElement('div');
        dot.className = `dot ${c}`;
        if (i === recentArr.length - 1) dot.classList.add('newest');
        dot.innerText = c;
        roadContainer.appendChild(dot);
    });
}

// ==========================================
// 5. XỬ LÝ LỊCH SỬ DỰ ĐOÁN
// ==========================================
function processPredictions() {
    allData.forEach(table => {
        const tableId = table.table;
        const results = table.result;
        if (!results) return;

        let tableHistory = predictionHistory.filter(h => h.table === tableId);

        if (tableHistory.length === 0 || (tableHistory.length > 0 && results.length < tableHistory[0].sessionIndex)) {
            predictionHistory = predictionHistory.filter(h => h.table !== tableId);

            for (let i = 5; i < results.length; i++) {
                const pastResults = results.substring(0, i);
                const pred = analyzeMarkov(pastResults);
                const actualNext = results[i];

                if (pred.raw === '?' || !actualNext) continue;

                predictionHistory.push({
                    table: tableId,
                    sessionIndex: i + 1,
                    pred: pred.raw,
                    predText: pred.pred,
                    actual: actualNext,
                    status: actualNext === 'T' ? 'hoa' : (pred.raw === actualNext ? 'win' : 'lose'),
                    time: Date.now() - (results.length - i) * 60000
                });
            }

            const currentPred = analyzeMarkov(results);
            if (currentPred.raw !== '?') {
                predictionHistory.push({
                    table: tableId,
                    sessionIndex: results.length + 1,
                    pred: currentPred.raw,
                    predText: currentPred.pred,
                    actual: null,
                    status: 'pending',
                    time: Date.now()
                });
            }
        } else {
            let pendingPred = predictionHistory.find(h => h.table === tableId && h.status === 'pending');

            if (pendingPred && results.length >= pendingPred.sessionIndex) {
                const actualResult = results[pendingPred.sessionIndex - 1];
                if (actualResult) {
                    pendingPred.actual = actualResult;
                    pendingPred.status = actualResult === 'T' ? 'hoa' : (pendingPred.pred === actualResult ? 'win' : 'lose');
                }
            }

            let nextPending = predictionHistory.find(h => h.table === tableId && h.status === 'pending');
            if (!nextPending) {
                const currentPred = analyzeMarkov(results);
                if (currentPred.raw !== '?') {
                    predictionHistory.push({
                        table: tableId,
                        sessionIndex: results.length + 1,
                        pred: currentPred.raw,
                        predText: currentPred.pred,
                        actual: null,
                        status: 'pending',
                        time: Date.now()
                    });
                }
            }
        }
    });

    renderHistory();
}

function renderHistory() {
    const list = document.getElementById('historyList');
    const tableId = document.getElementById('tableSelect').value;

    if (!tableId) return;

    let tableHistory = predictionHistory.filter(h => h.table === tableId);
    tableHistory.sort((a, b) => b.sessionIndex - a.sessionIndex);
    tableHistory = tableHistory.slice(0, 15);

    if (tableHistory.length === 0) {
        list.innerHTML = '<div class="history-empty">Chưa có lịch sử dự đoán.</div>';
        return;
    }

    list.innerHTML = tableHistory.map(h => {
        let statusHtml = '';
        let itemClass = '';

        if (h.status === 'win') {
            statusHtml = '<span class="h-status win">HỐT BẠC</span>';
            itemClass = 'win';
        } else if (h.status === 'lose') {
            statusHtml = '<span class="h-status lose">SAI</span>';
            itemClass = 'lose';
        } else if (h.status === 'hoa') {
            statusHtml = '<span class="h-status hoa">HÒA</span>';
            itemClass = 'hoa';
        } else {
            statusHtml = '<span class="h-status pending">CHỜ</span>';
        }

        let actualText = '--';
        let actualCls = '';
        if (h.actual === 'B') { actualText = 'CÁI'; actualCls = 'cai'; }
        else if (h.actual === 'P') { actualText = 'CON'; actualCls = 'con'; }
        else if (h.actual === 'T') { actualText = 'HÒA'; actualCls = 'tie'; }

        return `
        <div class="history-item ${itemClass}">
            <div class="h-session">#${h.sessionIndex}</div>
            <div class="h-pred ${h.pred === 'B' ? 'cai' : h.pred === 'P' ? 'con' : 'tie'}">${h.predText}</div>
            <div class="h-actual ${actualCls}">${actualText}</div>
            ${statusHtml}
        </div>
        `;
    }).join('');
}

// ==========================================
// 6. CỬA SỔ NỔI (PiP) — DỰ ĐOÁN BÀN ĐANG CHỌN
// ==========================================
const PIP_HTML = `
<div class="pip-card">
    <div class="pip-head">
        <span class="pip-live"><span class="pip-dot"></span>LIVE</span>
        <span class="pip-table" id="pipTable">BÀN —</span>
        <button class="pip-x" id="pipClose" type="button" aria-label="Đóng">×</button>
    </div>
    <div class="pip-body">
        <div class="pip-label">Dự đoán phiên tới</div>
        <div class="pip-result wait" id="pipResult">CHỜ...</div>
        <div class="pip-conf" id="pipConf"></div>
    </div>
    <div class="pip-foot" id="pipTime">--:--:--</div>
</div>`;

let pipWin = null;
let pipFloat = null;
let pipLastData = null;

function pipRoot() {
    if (pipWin && !pipWin.closed) return pipWin.document;
    return pipFloat;
}

function pipQ(root, id) {
    if (!root) return null;
    if (typeof root.getElementById === 'function') return root.getElementById(id);
    return root.querySelector('#' + id);
}

function paintPip(data) {
    if (data) pipLastData = data;
    const root = pipRoot();
    if (!root) return;
    const d = data || pipLastData;
    const tableEl = pipQ(root, 'pipTable');
    const resEl = pipQ(root, 'pipResult');
    const confEl = pipQ(root, 'pipConf');
    const timeEl = pipQ(root, 'pipTime');
    if (!tableEl || !resEl) return;

    tableEl.innerText = 'BÀN ' + (currentTable ? currentTable.table : '—');

    if (d) {
        resEl.innerText = d.pred;
        resEl.className = 'pip-result ' + (d.cls || 'wait');
        confEl.innerText = d.conf > 0 ? `Độ tin cậy ${d.conf}%` : '';
    }

    if (timeEl) {
        const t = new Date();
        timeEl.innerText = 'cập nhật ' + String(t.getHours()).padStart(2, '0') + ':' +
            String(t.getMinutes()).padStart(2, '0') + ':' + String(t.getSeconds()).padStart(2, '0');
    }
}

function pipBtnState(on) {
    const btn = document.getElementById('pipBtn');
    if (btn) btn.classList.toggle('active', !!on);
}

function closePip() {
    if (pipWin && !pipWin.closed) { try { pipWin.close(); } catch {} }
    pipWin = null;
    if (pipFloat) { pipFloat.remove(); pipFloat = null; }
    document.removeEventListener('visibilitychange', onPipVisible);
    pipBtnState(false);
}

function onPipVisible() {
    if (!document.hidden) paintPip();
}

function openFloatPip() {
    if (pipFloat) return;
    pipFloat = document.createElement('div');
    pipFloat.className = 'pip-float';
    pipFloat.innerHTML = PIP_HTML;
    document.body.appendChild(pipFloat);
    pipFloat.querySelector('#pipClose').addEventListener('click', closePip);

    // kéo thả
    const head = pipFloat.querySelector('.pip-head');
    let drag = null;
    head.addEventListener('pointerdown', (e) => {
        if (e.target.closest('#pipClose')) return;
        const r = pipFloat.getBoundingClientRect();
        drag = { x: e.clientX - r.left, y: e.clientY - r.top };
        pipFloat.style.right = 'auto';
        pipFloat.style.bottom = 'auto';
        pipFloat.style.left = r.left + 'px';
        pipFloat.style.top = r.top + 'px';
        head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const w = pipFloat.offsetWidth, h = pipFloat.offsetHeight;
        const x = Math.min(Math.max(0, e.clientX - drag.x), window.innerWidth - w);
        const y = Math.min(Math.max(0, e.clientY - drag.y), window.innerHeight - h);
        pipFloat.style.left = x + 'px';
        pipFloat.style.top = y + 'px';
    });
    head.addEventListener('pointerup', () => { drag = null; });
    head.addEventListener('pointercancel', () => { drag = null; });

    paintPip();
    pipBtnState(true);
}

async function openPipWindow() {
    const pipApi = window.documentPictureInPicture;
    if (!pipApi || typeof pipApi.requestWindow !== 'function') {
        openFloatPip();
        return;
    }
    try {
        const win = await pipApi.requestWindow({ width: 300, height: 208 });
        pipWin = win;

        const doc = win.document;
        doc.head.innerHTML = '<meta charset="utf-8"><title>Kim99 — Dự đoán</title>' +
            Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
                .map(l => l.outerHTML).join('');
        doc.body.className = 'pip-window';
        doc.body.innerHTML = PIP_HTML;
        doc.getElementById('pipClose').addEventListener('click', closePip);

        win.addEventListener('pagehide', () => {
            pipWin = null;
            pipBtnState(false);
        });

        paintPip();
        pipBtnState(true);
    } catch (e) {
        openPipWindow.__failed = true;
        openFloatPip();
    }
}

function togglePip() {
    if (pipWin && !pipWin.closed) { closePip(); return; }
    if (pipFloat) { closePip(); return; }
    openPipWindow();
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (pipWin || pipFloat)) paintPip();
});

// ==========================================
// 7. KHỞI TẠO (3 GIÂY / LẦN)
// ==========================================
window.onload = () => {
    const pipBtn = document.getElementById('pipBtn');
    if (pipBtn) pipBtn.addEventListener('click', togglePip);
    fetchData();
    setInterval(fetchData, 3000);
};
