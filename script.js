
"use strict";

// =====================================================
// LUCKY DRAW 2027 - COUNTRY MATE
// MANUAL DRAW: START / END
// PREMIUM NOTIFICATION SYSTEM
// =====================================================

// 1. CẤU HÌNH
const STORAGE_KEY = "luckydraw_2027_data";
const AUTO_NEXT_DELAY = 2800;
const TOAST_DURATION = 4000;
const MAX_TOASTS = 4;

// 2. DỮ LIỆU NHÂN VIÊN
function getEmployeeSource() {
    if (Array.isArray(window.employeeData)) {
        return window.employeeData;
    }

    if (
        typeof employeeData !== "undefined" &&
        Array.isArray(employeeData)
    ) {
        return employeeData;
    }

    return [];
}

function normalizeEmployee(employee, index) {
    return {
        maNV: String(
            employee.maNV ??
            employee.MaNV ??
            employee.employeeId ??
            employee.id ??
            index + 1
        ).trim(),

        hoTen: String(
            employee.hoTen ??
            employee.HoTen ??
            employee.ho_ten ??
            employee.name ??
            "Chưa có tên"
        ).trim(),

        phongBan: String(
            employee.phongBan ??
            employee.PhongBan ??
            employee.department ??
            employee.boPhan ??
            ""
        ).trim()
    };
}

const employees = getEmployeeSource().map(normalizeEmployee);

// 3. DỮ LIỆU CHƯƠNG TRÌNH
let prizes = [];
let winners = [];
let selectedPrizeId = null;

let isDrawing = false;
let isWaitingNextDraw = false;

let drawInterval = null;
let autoNextTimeout = null;
let winnerMusicFallback = null;

let audioEnabled = false;
let isMuted = false;

let fireworksAnimation = null;
let fireworksParticles = [];

let currentDrawingEmployee = null;

// 4. LẤY PHẦN TỬ HTML
const $ = id => document.getElementById(id);

const elements = {
    drawNav: $("drawNav"),
    adminNav: $("adminNav"),

    drawScreen: $("drawScreen"),
    adminScreen: $("adminScreen"),

    currentPrize: $("currentPrize"),
    prizeProgress: $("prizeProgress"),

    message: $("message"),
    winnerInfo: $("winnerInfo"),
    winnerDisplay: $("winnerDisplay"),

    startButton: $("startButton"),
    endButton: $("endButton"),
    drawStatus: $("drawStatus"),

    totalEmployeeCount: $("totalEmployeeCount"),
    wonEmployeeCount: $("wonEmployeeCount"),
    remainingEmployeeCount: $("remainingEmployeeCount"),

    audioToggle: $("audioToggle"),
    volumeControl: $("volumeControl"),
    volumeValue: $("volumeValue"),

    backgroundMusic: $("backgroundMusic"),
    spinMusic: $("spinMusic"),
    winnerMusic: $("winnerMusic"),

    toggleResultsButton: $("toggleResultsButton"),
    resultsSection: $("resultsSection"),
    resultsList: $("resultsList"),

    prizeForm: $("prizeForm"),
    prizeName: $("prizeName"),
    prizeLimit: $("prizeLimit"),
    adminPrizeProgress: $("adminPrizeProgress"),
    prizeList: $("prizeList"),

    employeeListCount: $("employeeListCount"),
    employeeSearch: $("employeeSearch"),
    employeeList: $("employeeList"),

    exportButton: $("exportButton"),
    resetButton: $("resetButton"),

    fireworksCanvas: $("fireworksCanvas")
};

// =====================================================
// 5. TIỆN ÍCH
// =====================================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function createId() {
    return "prize_" + Date.now() + "_" +
        Math.random().toString(36).slice(2, 8);
}

function getSelectedPrize() {
    return prizes.find(
        prize => prize.id === selectedPrizeId
    ) || null;
}

function getWinnerIds() {
    return new Set(
        winners.map(winner => String(winner.maNV))
    );
}

function getAvailableEmployees() {
    const winnerIds = getWinnerIds();

    return employees.filter(employee =>
        !winnerIds.has(String(employee.maNV))
    );
}

function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleString("vi-VN");
}

// =====================================================
// 6. HỆ THỐNG THÔNG BÁO PREMIUM
// =====================================================

function showMessage(message, type = "normal") {
    if (elements.message) {
        elements.message.textContent = message;

        const colors = {
            success: "#55e6a5",
            error: "#ff6675",
            warning: "#ffc857",
            normal: "#91a0b8"
        };

        elements.message.style.color =
            colors[type] || colors.normal;
    }

    const container = $("toastContainer");

    if (!container) return;

    const settings = {
        success: {
            icon: "✓",
            title: "THÀNH CÔNG"
        },

        error: {
            icon: "✕",
            title: "ĐÃ XẢY RA LỖI"
        },

        warning: {
            icon: "!",
            title: "CẢNH BÁO"
        },

        normal: {
            icon: "ℹ",
            title: "THÔNG BÁO"
        }
    };

    const config = settings[type] || settings.normal;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;

    const icon = document.createElement("div");
    icon.className = "toast-icon";
    icon.textContent = config.icon;

    const content = document.createElement("div");
    content.className = "toast-content";

    const title = document.createElement("div");
    title.className = "toast-title";
    title.textContent = config.title;

    const text = document.createElement("div");
    text.className = "toast-message";
    text.textContent = message;

    const close = document.createElement("button");
    close.className = "toast-close";
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Đóng thông báo");

    const progress = document.createElement("div");
    progress.className = "toast-progress";

    content.append(title, text);
    toast.append(icon, content, close, progress);

    container.appendChild(toast);

    let removed = false;
    let removeTimeout;

    function removeToast() {
        if (removed) return;

        removed = true;
        clearTimeout(removeTimeout);

        toast.classList.add("hide");

        setTimeout(() => {
            toast.remove();
        }, 300);
    }

    close.addEventListener("click", removeToast);

    removeTimeout = setTimeout(
        removeToast,
        TOAST_DURATION
    );

    while (container.children.length > MAX_TOASTS) {
        container.firstElementChild.remove();
    }
}

// =====================================================
// 6.1. HỘP THOẠI XÁC NHẬN PREMIUM
// =====================================================

function setupConfirmModal() {
    if ($("resetConfirmModal")) return;

    const style = document.createElement("style");
    style.id = "luckyConfirmModalStyle";

    style.textContent = `
        #resetConfirmModal {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            justify-content: center;
            align-items: flex-start;
            padding: 12vh 20px 30px;
            background: rgba(3, 8, 22, 0.78);
            backdrop-filter: blur(8px);
            opacity: 0;
            visibility: hidden;
            transition: opacity .3s ease, visibility .3s ease;
        }

        #resetConfirmModal.active {
            opacity: 1;
            visibility: visible;
        }

        #resetConfirmModal .confirm-box {
            position: relative;
            width: 100%;
            max-width: 470px;
            padding: 35px 32px 30px;
            border: 1px solid rgba(255, 196, 87, .55);
            border-radius: 22px;
            background: linear-gradient(145deg, #172644, #0b1429);
            box-shadow:
                0 25px 80px rgba(0, 0, 0, .55),
                0 0 35px rgba(255, 190, 70, .12);
            text-align: center;
            transform: translateY(-45px) scale(.96);
            opacity: 0;
            transition:
                transform .4s cubic-bezier(.2,.8,.2,1),
                opacity .3s ease;
        }

        #resetConfirmModal.active .confirm-box {
            transform: translateY(0) scale(1);
            opacity: 1;
        }

        #resetConfirmModal .confirm-icon {
            width: 76px;
            height: 76px;
            margin: 0 auto 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            color: #ffc857;
            font-size: 36px;
            font-weight: 800;
            background: rgba(255, 190, 70, .12);
            border: 2px solid rgba(255, 190, 70, .45);
        }

        #resetConfirmModal .confirm-title {
            margin: 0 0 14px;
            color: #ffffff;
            font-size: 23px;
            font-weight: 800;
            letter-spacing: 1px;
        }

        #resetConfirmModal .confirm-description {
            margin: 0 auto 18px;
            max-width: 370px;
            color: #c5d0e3;
            font-size: 14px;
            line-height: 1.7;
        }

        #resetConfirmModal .confirm-warning {
            margin: 0 0 26px;
            padding: 13px 15px;
            border: 1px solid rgba(255, 102, 117, .25);
            border-radius: 10px;
            background: rgba(255, 75, 90, .09);
            color: #ff9ba4;
            font-size: 13px;
            line-height: 1.6;
        }

        #resetConfirmModal .confirm-actions {
            display: flex;
            justify-content: center;
            gap: 12px;
        }

        #resetConfirmModal .confirm-button {
            min-height: 46px;
            flex: 1;
            padding: 12px 16px;
            border: none;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 800;
            letter-spacing: .5px;
            cursor: pointer;
            transition: transform .2s ease, filter .2s ease;
        }

        #resetConfirmModal .confirm-button:hover {
            transform: translateY(-2px);
            filter: brightness(1.15);
        }

        #resetConfirmModal .confirm-cancel {
            color: #e1e9f5;
            background: #34435e;
            border: 1px solid rgba(255,255,255,.12);
        }

        #resetConfirmModal .confirm-accept {
            color: #ffffff;
            background: linear-gradient(135deg, #e94b55, #b92339);
            box-shadow: 0 5px 18px rgba(220, 45, 65, .25);
        }

        @media (max-width: 480px) {
            #resetConfirmModal {
                padding: 18vh 14px 20px;
            }

            #resetConfirmModal .confirm-box {
                padding: 28px 20px 24px;
            }

            #resetConfirmModal .confirm-title {
                font-size: 19px;
            }

            #resetConfirmModal .confirm-actions {
                flex-direction: column;
            }
        }
    `;

    document.head.appendChild(style);

    const modal = document.createElement("div");
    modal.id = "resetConfirmModal";

    modal.innerHTML = `
        <div class="confirm-box" role="dialog"
             aria-modal="true"
             aria-labelledby="resetConfirmTitle">

            <div class="confirm-icon">!</div>

            <h2 class="confirm-title" id="resetConfirmTitle">
                XÁC NHẬN ĐẶT LẠI
            </h2>

            <p class="confirm-description">
                Bạn có chắc chắn muốn đặt lại toàn bộ chương trình
                LuckyDraw 2027 không?
            </p>

            <div class="confirm-warning">
                <strong>CHÚ Ý:</strong><br>
                Toàn bộ giải thưởng đã tạo và kết quả quay thưởng
                sẽ bị xóa. Danh sách nhân viên gốc vẫn được giữ nguyên.
            </div>

            <div class="confirm-actions">
                <button type="button"
                        class="confirm-button confirm-cancel"
                        id="cancelResetButton">
                    HỦY BỎ
                </button>

                <button type="button"
                        class="confirm-button confirm-accept"
                        id="acceptResetButton">
                    ĐẶT LẠI NGAY
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeResetConfirm();
        }
    });

    $("cancelResetButton").addEventListener(
        "click",
        closeResetConfirm
    );

    $("acceptResetButton").addEventListener("click", () => {
        closeResetConfirm();
        performResetDrawData();
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape" &&
            modal.classList.contains("active")
        ) {
            closeResetConfirm();
        }
    });
}

function openResetConfirm() {
    setupConfirmModal();
    $("resetConfirmModal")?.classList.add("active");
}

function closeResetConfirm() {
    $("resetConfirmModal")?.classList.remove("active");
}

// =====================================================
// 7. TỔNG SỐ SUẤT THƯỞNG
// =====================================================

function getTotalPrizeSlots() {
    return prizes.reduce((total, prize) => {
        return total + Math.max(
            0,
            Number(prize.limit) || 0
        );
    }, 0);
}

// Người trúng đầu tiên có số công bố lớn nhất
function getWinnerDrawNumber(winner, index) {
    return Math.max(
        1,
        getTotalPrizeSlots() - index
    );
}

// =====================================================
// 8. LƯU VÀ ĐỌC DỮ LIỆU
// =====================================================

function saveData() {
    const data = {
        prizes,
        winners,
        selectedPrizeId
    };

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(data)
        );
    } catch (error) {
        console.error("Không thể lưu dữ liệu:", error);

        showMessage(
            "Không thể lưu dữ liệu trên trình duyệt.",
            "error"
        );
    }
}

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return;

        const data = JSON.parse(saved);

        if (Array.isArray(data.prizes)) {
            prizes = data.prizes.map(prize => ({
                id: String(prize.id || createId()),
                name: String(prize.name || "Giải thưởng"),
                limit: Math.max(
                    1,
                    Number(prize.limit) || 1
                )
            }));
        }

        if (Array.isArray(data.winners)) {
            winners = data.winners.map(winner => ({
                ...winner,
                maNV: String(winner.maNV ?? "")
            }));
        }

        selectedPrizeId = data.selectedPrizeId || null;

        if (!prizes.some(
            prize => prize.id === selectedPrizeId
        )) {
            selectedPrizeId = null;
        }

        // Cập nhật lại số công bố theo tổng số suất hiện tại
        winners = winners.map((winner, index) => ({
            ...winner,
            drawNumber: getWinnerDrawNumber(winner, index)
        }));

        saveData();

    } catch (error) {
        console.error("Dữ liệu lưu bị lỗi:", error);

        prizes = [];
        winners = [];
        selectedPrizeId = null;
    }
}

// =====================================================
// 9. QUẢN LÝ MÀN HÌNH
// =====================================================

function showDrawScreen() {
    if (isDrawing) return;

    elements.drawScreen?.classList.add("active");
    elements.adminScreen?.classList.remove("active");

    elements.drawNav?.classList.add("active");
    elements.adminNav?.classList.remove("active");
}

function showAdminScreen() {
    if (isDrawing) return;

    elements.adminScreen?.classList.add("active");
    elements.drawScreen?.classList.remove("active");

    elements.adminNav?.classList.add("active");
    elements.drawNav?.classList.remove("active");

    renderAll();
}

// =====================================================
// 10. THỐNG KÊ NHÂN VIÊN
// =====================================================

function renderEmployeeCount() {
    const total = employees.length;
    const won = getWinnerIds().size;
    const remaining = getAvailableEmployees().length;

    if (elements.totalEmployeeCount) {
        elements.totalEmployeeCount.textContent = total;
    }

    if (elements.wonEmployeeCount) {
        elements.wonEmployeeCount.textContent = won;
    }

    if (elements.remainingEmployeeCount) {
        elements.remainingEmployeeCount.textContent = remaining;
    }

    const oldCount = $("employeeCount");

    if (oldCount) {
        oldCount.textContent =
            `Tổng: ${total} | Đã trúng: ${won} | Còn lại: ${remaining}`;
    }
}

// =====================================================
// 11. QUẢN LÝ GIẢI THƯỞNG
// =====================================================

function getPrizeWinners(prizeId) {
    return winners.filter(
        winner => winner.prizeId === prizeId
    );
}

function getPrizeRemaining(prize) {
    return Math.max(
        0,
        prize.limit - getPrizeWinners(prize.id).length
    );
}

function renderCurrentPrize() {
    const prize = getSelectedPrize();

    if (!prize) {
        if (elements.currentPrize) {
            elements.currentPrize.textContent =
                "CHƯA CÓ GIẢI THƯỞNG";
        }

        if (elements.prizeProgress) {
            elements.prizeProgress.textContent =
                "Vui lòng thêm và chọn giải thưởng trong phần quản trị";
        }

        if (elements.adminPrizeProgress) {
            elements.adminPrizeProgress.textContent =
                "Chưa có giải thưởng được chọn";
        }

        if (elements.startButton) {
            elements.startButton.disabled = true;
            elements.startButton.textContent =
                isWaitingNextDraw
                    ? "ĐANG CHUẨN BỊ..."
                    : "ĐÃ HOÀN THÀNH";
        }

        if (elements.endButton) {
            elements.endButton.disabled = !isDrawing;
        }

        return;
    }

    const completed = getPrizeWinners(prize.id).length;
    const remaining = getPrizeRemaining(prize);
    const availableEmployees = getAvailableEmployees().length;

    if (elements.currentPrize) {
        elements.currentPrize.textContent = prize.name;
    }

    if (elements.prizeProgress) {
        elements.prizeProgress.textContent =
            `Đã có ${completed}/${prize.limit} người trúng · Còn ${remaining} suất`;
    }

    if (elements.adminPrizeProgress) {
        elements.adminPrizeProgress.textContent =
            `${prize.name}: ${completed}/${prize.limit} người trúng`;
    }

    if (elements.startButton) {
        const canStart =
            !isDrawing &&
            !isWaitingNextDraw &&
            remaining > 0 &&
            availableEmployees > 0;

        elements.startButton.disabled = !canStart;

        if (isDrawing) {
            elements.startButton.textContent = "ĐANG QUAY...";
        } else if (isWaitingNextDraw) {
            elements.startButton.textContent = "ĐANG CHUẨN BỊ...";
        } else if (remaining <= 0 || availableEmployees <= 0) {
            elements.startButton.textContent = "ĐÃ HOÀN THÀNH";
        } else {
            elements.startButton.textContent = "▶ BẮT ĐẦU";
        }
    }

    if (elements.endButton) {
        elements.endButton.disabled = !isDrawing;
    }
}

function renderPrizeList() {
    if (!elements.prizeList) return;

    if (prizes.length === 0) {
        elements.prizeList.innerHTML =
            `<p class="empty-message">Chưa có giải thưởng nào.</p>`;
        return;
    }

    elements.prizeList.innerHTML = prizes.map((prize, index) => {
        const completed = getPrizeWinners(prize.id).length;
        const remaining = getPrizeRemaining(prize);
        const selected = prize.id === selectedPrizeId;

        return `
            <div class="prize-item ${selected ? "selected" : ""}">
                <div class="prize-item-info">
                    <strong>${index + 1}. ${escapeHTML(prize.name)}</strong>

                    <span>
                        ${completed}/${prize.limit} người trúng
                        · Còn ${remaining} suất
                    </span>
                </div>

                <div class="prize-item-actions">
                    <button
                        type="button"
                        class="select-prize-button"
                        data-action="select-prize"
                        data-id="${escapeHTML(prize.id)}"
                        ${selected ? "disabled" : ""}
                    >
                        ${selected ? "ĐANG CHỌN" : "CHỌN GIẢI"}
                    </button>

                    <button
                        type="button"
                        class="delete-prize-button"
                        data-action="delete-prize"
                        data-id="${escapeHTML(prize.id)}"
                    >
                        XÓA
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

// THÊM GIẢI THƯỞNG
function addPrize(event) {
    event.preventDefault();

    if (isDrawing) {
        showMessage(
            "Không thể thêm giải thưởng khi đang quay.",
            "warning"
        );
        return;
    }

    const name = elements.prizeName?.value.trim();
    const limit = Number(elements.prizeLimit?.value);

    if (!name) {
        showMessage(
            "Vui lòng nhập tên giải thưởng.",
            "warning"
        );
        return;
    }

    if (!Number.isInteger(limit) || limit < 1) {
        showMessage(
            "Số lượng người trúng phải từ 1 trở lên.",
            "warning"
        );
        return;
    }

    if (getTotalPrizeSlots() + limit > employees.length) {
        showMessage(
            `Tổng số suất thưởng không được vượt quá ${employees.length} nhân viên.`,
            "error"
        );
        return;
    }

    const prize = {
        id: createId(),
        name,
        limit
    };

    prizes.push(prize);

    // Cập nhật số công bố sau khi thêm giải
    winners = winners.map((winner, index) => ({
        ...winner,
        drawNumber: getWinnerDrawNumber(winner, index)
    }));

    const currentPrize = getSelectedPrize();

    if (
        !currentPrize ||
        getPrizeRemaining(currentPrize) <= 0
    ) {
        selectedPrizeId = prize.id;
    }

    elements.prizeForm?.reset();

    if (elements.prizeLimit) {
        elements.prizeLimit.value = 1;
    }

    saveData();
    renderAll();

    showMessage(
        `Đã thêm giải thưởng: ${name}`,
        "success"
    );
}

function selectPrize(prizeId) {
    if (isDrawing) return;

    const prize = prizes.find(
        item => item.id === prizeId
    );

    if (!prize) return;

    if (getPrizeRemaining(prize) <= 0) {
        showMessage(
            "Giải thưởng này đã quay đủ số lượng người trúng.",
            "warning"
        );
        return;
    }

    selectedPrizeId = prizeId;

    saveData();
    renderAll();
    showDrawScreen();

    showMessage(
        `Đã chọn giải thưởng: ${prize.name}`,
        "success"
    );
}

// XÓA GIẢI
function deletePrize(prizeId) {
    if (isDrawing) return;

    if (winners.length > 0) {
        showMessage(
            "Chương trình đã có người trúng thưởng. Không thể xóa giải để bảo toàn kết quả. Bạn vẫn có thể thêm giải mới.",
            "warning"
        );
        return;
    }

    const prize = prizes.find(
        item => item.id === prizeId
    );

    if (!prize) return;

    if (!confirm(
        `Bạn có chắc muốn xóa giải "${prize.name}"?`
    )) {
        return;
    }

    prizes = prizes.filter(
        item => item.id !== prizeId
    );

    if (selectedPrizeId === prizeId) {
        selectedPrizeId = null;

        const nextPrize = prizes.find(item =>
            getPrizeRemaining(item) > 0
        );

        selectedPrizeId = nextPrize?.id || null;
    }

    saveData();
    renderAll();

    showMessage(
        "Đã xóa giải thưởng.",
        "success"
    );
}

// =====================================================
// 12. TỰ CHỌN GIẢI TIẾP THEO
// =====================================================

function selectNextPendingPrize() {
    const currentIndex = prizes.findIndex(
        prize => prize.id === selectedPrizeId
    );

    let orderedPrizes;

    if (currentIndex >= 0) {
        orderedPrizes = [
            ...prizes.slice(currentIndex + 1),
            ...prizes.slice(0, currentIndex + 1)
        ];
    } else {
        orderedPrizes = [...prizes];
    }

    const nextPrize = orderedPrizes.find(prize =>
        getPrizeRemaining(prize) > 0
    );

    selectedPrizeId = nextPrize?.id || null;

    saveData();
    renderAll();
}

// =====================================================
// 13. HỆ THỐNG ÂM THANH
// =====================================================

function getAudioElements() {
    return [
        elements.backgroundMusic,
        elements.spinMusic,
        elements.winnerMusic
    ].filter(Boolean);
}

function stopAudio(audio) {
    if (!audio) return;

    audio.pause();

    try {
        audio.currentTime = 0;
    } catch (error) {
        // Bỏ qua nếu audio chưa tải
    }
}

function stopAllAudio() {
    getAudioElements().forEach(stopAudio);
}

function applyVolume() {
    const value =
        Number(elements.volumeControl?.value ?? 50) / 100;

    getAudioElements().forEach(audio => {
        audio.volume = isMuted ? 0 : value;
    });

    if (elements.volumeValue) {
        elements.volumeValue.textContent =
            `${Math.round(value * 100)}%`;
    }
}

function safePlay(audio) {
    if (!audio || !audioEnabled || isMuted) return;

    applyVolume();

    const playPromise = audio.play();

    if (
        playPromise &&
        typeof playPromise.catch === "function"
    ) {
        playPromise.catch(error => {
            console.warn(
                "Không thể phát âm thanh:",
                error
            );
        });
    }
}

function playBackgroundMusic() {
    if (!audioEnabled || isDrawing) return;

    stopAudio(elements.spinMusic);
    stopAudio(elements.winnerMusic);

    safePlay(elements.backgroundMusic);
}

function playSpinMusic() {
    if (!audioEnabled) return;

    stopAudio(elements.backgroundMusic);
    stopAudio(elements.winnerMusic);
    stopAudio(elements.spinMusic);

    safePlay(elements.spinMusic);
}

function playWinnerMusic() {
    if (!audioEnabled) return;

    stopAudio(elements.backgroundMusic);
    stopAudio(elements.spinMusic);
    stopAudio(elements.winnerMusic);

    safePlay(elements.winnerMusic);
}

function toggleAudio() {
    audioEnabled = !audioEnabled;

    if (audioEnabled) {
        isMuted = false;

        if (elements.audioToggle) {
            elements.audioToggle.textContent =
                "TẮT ÂM THANH";
        }

        if (isDrawing) {
            playSpinMusic();
        } else if (
            isWaitingNextDraw &&
            elements.winnerMusic &&
            !elements.winnerMusic.ended
        ) {
            // Đang chờ sau khi công bố: ưu tiên nhạc chúc mừng
            if (elements.winnerMusic.paused) {
                playWinnerMusic();
            }
        } else {
            playBackgroundMusic();
        }

    } else {
        stopAllAudio();

        if (elements.audioToggle) {
            elements.audioToggle.textContent =
                "BẬT ÂM THANH";
        }
    }

    applyVolume();
}

function handleWinnerMusicEnded() {
    clearTimeout(winnerMusicFallback);

    if (!isDrawing) {
        playBackgroundMusic();
    }
}

function setupAudio() {
    applyVolume();

    elements.audioToggle?.addEventListener(
        "click",
        toggleAudio
    );

    elements.volumeControl?.addEventListener(
        "input",
        applyVolume
    );

    elements.winnerMusic?.addEventListener(
        "ended",
        handleWinnerMusicEnded
    );
}

// =====================================================
// 14. HIỂN THỊ NHÂN VIÊN ĐANG QUAY
// =====================================================

function showRandomEmployee() {
    const available = getAvailableEmployees();

    if (available.length === 0) return;

    const randomIndex = Math.floor(
        Math.random() * available.length
    );

    const employee = available[randomIndex];

    currentDrawingEmployee = employee;

    if (elements.winnerInfo) {
        elements.winnerInfo.innerHTML = `
            <span class="winner-employee-name">
                ${escapeHTML(employee.hoTen)}
            </span>

            <span class="winner-employee-code">
                MÃ NHÂN VIÊN: ${escapeHTML(employee.maNV)}
            </span>
        `;
    }
}

// =====================================================
// 15. BẮT ĐẦU QUAY
// =====================================================

function startDraw() {
    if (isDrawing || isWaitingNextDraw) return;

    if (employees.length === 0) {
        showMessage(
            "Không tìm thấy dữ liệu nhân viên. Hãy kiểm tra employees.js.",
            "error"
        );
        return;
    }

    const prize = getSelectedPrize();

    if (!prize) {
        showMessage(
            "Bạn chưa chọn giải thưởng. Hãy thêm và chọn giải trước.",
            "warning"
        );
        return;
    }

    if (getPrizeRemaining(prize) <= 0) {
        showMessage(
            "Giải thưởng này đã đủ số lượng người trúng.",
            "warning"
        );

        selectNextPendingPrize();
        return;
    }

    if (getAvailableEmployees().length === 0) {
        showMessage(
            "Tất cả nhân viên đã trúng thưởng.",
            "warning"
        );
        return;
    }

    if (getTotalPrizeSlots() > employees.length) {
        showMessage(
            "Tổng số suất thưởng đang lớn hơn số nhân viên.",
            "error"
        );
        return;
    }

    clearTimeout(autoNextTimeout);
    clearTimeout(winnerMusicFallback);
    clearInterval(drawInterval);

    isDrawing = true;
    isWaitingNextDraw = false;
    currentDrawingEmployee = null;

    if (elements.startButton) {
        elements.startButton.disabled = true;
        elements.startButton.textContent = "ĐANG QUAY...";
    }

    if (elements.endButton) {
        elements.endButton.disabled = false;
    }

    if (elements.drawStatus) {
        elements.drawStatus.textContent =
            "ĐANG QUAY – NHẤN KẾT THÚC ĐỂ CÔNG BỐ";
    }

    if (elements.winnerDisplay) {
        elements.winnerDisplay.classList.remove("winner-pop");
    }

    showMessage(
        "ĐANG TÌM KIẾM CHỦ NHÂN MAY MẮN...",
        "normal"
    );

    playSpinMusic();

    showRandomEmployee();

    drawInterval = setInterval(
        showRandomEmployee,
        80
    );

    renderCurrentPrize();
}

// =====================================================
// 16. KẾT THÚC QUAY
// =====================================================

function finishDraw() {
    if (!isDrawing) return;

    clearInterval(drawInterval);
    drawInterval = null;

    const prize = getSelectedPrize();

    // Trường hợp không có giải đang chọn
    if (!prize) {
        isDrawing = false;
        isWaitingNextDraw = false;
        currentDrawingEmployee = null;

        stopAudio(elements.spinMusic);
        playBackgroundMusic();

        if (elements.endButton) {
            elements.endButton.disabled = true;
        }

        showMessage(
            "Không tìm thấy giải thưởng đang chọn.",
            "error"
        );

        renderCurrentPrize();
        return;
    }

    // Kiểm tra số suất còn lại
    if (getPrizeRemaining(prize) <= 0) {
        isDrawing = false;
        isWaitingNextDraw = false;
        currentDrawingEmployee = null;

        stopAudio(elements.spinMusic);
        playBackgroundMusic();

        if (elements.endButton) {
            elements.endButton.disabled = true;
        }

        selectNextPendingPrize();

        showMessage(
            "Giải thưởng này đã đủ số lượng người trúng.",
            "warning"
        );

        return;
    }

    // Xác định người trúng
    let winner = currentDrawingEmployee;

    const winnerIds = getWinnerIds();

    // Đảm bảo không có nhân viên trúng lặp
    if (
        !winner ||
        winnerIds.has(String(winner.maNV))
    ) {
        const available = getAvailableEmployees();

        if (available.length === 0) {
            isDrawing = false;
            isWaitingNextDraw = false;
            currentDrawingEmployee = null;

            stopAudio(elements.spinMusic);
            playBackgroundMusic();

            if (elements.endButton) {
                elements.endButton.disabled = true;
            }

            showMessage(
                "Không còn nhân viên đủ điều kiện quay.",
                "error"
            );

            renderCurrentPrize();
            return;
        }

        winner = available[
            Math.floor(Math.random() * available.length)
        ];
    }

    // Số công bố giảm dần
    const drawNumber =
        getTotalPrizeSlots() - winners.length;

    const winnerData = {
        maNV: String(winner.maNV),
        hoTen: winner.hoTen,
        phongBan: winner.phongBan,
        prizeId: prize.id,
        prizeName: prize.name,
        drawNumber,
        time: new Date().toISOString()
    };

    // Lưu kết quả theo thứ tự quay
    winners.push(winnerData);

    // Chuyển sang trạng thái chờ
    isDrawing = false;
    isWaitingNextDraw = true;
    currentDrawingEmployee = winner;

    stopAudio(elements.spinMusic);

    // Hiển thị người trúng
    if (elements.winnerInfo) {
        elements.winnerInfo.innerHTML = `
            <span class="winner-employee-name">
                ${escapeHTML(winner.hoTen)}
            </span>

            <span class="winner-employee-code">
                MÃ NHÂN VIÊN: ${escapeHTML(winner.maNV)}
            </span>
        `;
    }

    // Hiệu ứng tên người trúng
    if (elements.winnerDisplay) {
        elements.winnerDisplay.classList.remove("winner-pop");

        void elements.winnerDisplay.offsetWidth;

        elements.winnerDisplay.classList.add("winner-pop");
    }

    if (elements.drawStatus) {
        elements.drawStatus.textContent =
            "ĐÃ CÔNG BỐ NGƯỜI TRÚNG THƯỞNG";
    }

    if (elements.startButton) {
        elements.startButton.disabled = true;
        elements.startButton.textContent =
            "ĐANG CHUẨN BỊ...";
    }

    if (elements.endButton) {
        elements.endButton.disabled = true;
    }

    // Lưu và cập nhật giao diện
    saveData();
    renderAll();

    showMessage(
        `CHÚC MỪNG ${winner.hoTen} ĐÃ TRÚNG ${prize.name}!`,
        "success"
    );

    // Pháo hoa và nhạc chúc mừng
    launchFireworks();
    playWinnerMusic();

    // Dự phòng nếu nhạc chúc mừng không phát
    clearTimeout(winnerMusicFallback);

    if (audioEnabled) {
        winnerMusicFallback = setTimeout(() => {
            if (
                isWaitingNextDraw &&
                (
                    !elements.winnerMusic ||
                    elements.winnerMusic.paused ||
                    elements.winnerMusic.ended
                )
            ) {
                playBackgroundMusic();
            }
        }, 30000);
    }

    // Nếu giải đã đủ số lượng, tự chọn giải tiếp theo
    if (getPrizeRemaining(prize) <= 0) {
        selectNextPendingPrize();
    }

    // Chờ trước khi cho phép quay lượt tiếp theo
    clearTimeout(autoNextTimeout);

    autoNextTimeout = setTimeout(() => {
        isWaitingNextDraw = false;

        if (!getSelectedPrize()) {
            showMessage(
                "Đã hoàn thành các giải thưởng. Bạn có thể thêm giải mới trong phần quản trị.",
                "success"
            );
        } else if (getAvailableEmployees().length === 0) {
            showMessage(
                "Tất cả nhân viên đã trúng thưởng.",
                "warning"
            );
        } else {
            showMessage(
                "Sẵn sàng cho lượt quay tiếp theo.",
                "normal"
            );
        }

        if (elements.drawStatus) {
            elements.drawStatus.textContent =
                "Nhấn BẮT ĐẦU để quay và KẾT THÚC để công bố";
        }

        renderCurrentPrize();

    }, AUTO_NEXT_DELAY);
}

// =====================================================
// 17. DANH SÁCH KẾT QUẢ
// =====================================================

function renderResults() {
    if (!elements.resultsList) return;

    if (winners.length === 0) {
        elements.resultsList.innerHTML =
            `<p class="empty-message">Chưa có kết quả quay thưởng</p>`;
        return;
    }

    // Người trúng mới nhất hiển thị trên cùng
    const reversedWinners = [...winners].reverse();

    elements.resultsList.innerHTML = reversedWinners.map(winner => {
        const originalIndex = winners.indexOf(winner);

        return `
            <div class="result-item">
                <div class="result-number">
                    ${getWinnerDrawNumber(winner, originalIndex)}
                </div>

                <div class="result-info">
                    <strong class="result-winner-name">
                        ${escapeHTML(winner.hoTen)}
                    </strong>

                    <span>
                        MÃ NV: ${escapeHTML(winner.maNV)}
                        · ${escapeHTML(
                            winner.phongBan ||
                            "Chưa cập nhật phòng ban"
                        )}
                    </span>
                </div>

                <div class="result-prize">
                    <strong>${escapeHTML(winner.prizeName)}</strong>
                    <span>${escapeHTML(formatDate(winner.time))}</span>
                </div>
            </div>
        `;
    }).join("");
}

// =====================================================
// 18. DANH SÁCH NHÂN VIÊN
// =====================================================

function renderEmployeeList() {
    if (!elements.employeeList) return;

    const keyword = elements.employeeSearch?.value
        .trim()
        .toLowerCase() || "";

    const winnerIds = getWinnerIds();

    const filteredEmployees = employees.filter(employee => {
        const searchText = [
            employee.maNV,
            employee.hoTen,
            employee.phongBan
        ].join(" ").toLowerCase();

        return searchText.includes(keyword);
    });

    if (elements.employeeListCount) {
        elements.employeeListCount.textContent =
            `${filteredEmployees.length}/${employees.length} nhân viên`;
    }

    if (filteredEmployees.length === 0) {
        elements.employeeList.innerHTML = `
            <tr>
                <td colspan="5" style="text-align:center;padding:25px;">
                    Không tìm thấy nhân viên
                </td>
            </tr>
        `;
        return;
    }

    elements.employeeList.innerHTML =
        filteredEmployees.map((employee, index) => {
            const hasWon = winnerIds.has(
                String(employee.maNV)
            );

            return `
                <tr>
                    <td>${index + 1}</td>
                    <td>${escapeHTML(employee.maNV)}</td>
                    <td>${escapeHTML(employee.hoTen)}</td>
                    <td>${escapeHTML(employee.phongBan)}</td>

                    <td>
                        <span class="employee-status ${
                            hasWon ? "won" : "available"
                        }">
                            ${
                                hasWon
                                    ? "ĐÃ TRÚNG THƯỞNG"
                                    : "CHƯA TRÚNG"
                            }
                        </span>
                    </td>
                </tr>
            `;
        }).join("");
}

// =====================================================
// 19. ẨN / HIỆN KẾT QUẢ
// =====================================================

function toggleResults() {
    elements.resultsSection?.classList.toggle("hidden");
}

// =====================================================
// 20. XUẤT KẾT QUẢ CSV
// =====================================================

function exportResults() {
    if (winners.length === 0) {
        showMessage(
            "Chưa có kết quả để xuất.",
            "warning"
        );
        return;
    }

    const header = [
        "So cong bo",
        "Ma nhan vien",
        "Ho va ten",
        "Phong ban",
        "Giai thuong",
        "Thoi gian trung"
    ];

    const rows = winners.map((winner, index) => [
        getWinnerDrawNumber(winner, index),
        winner.maNV,
        winner.hoTen,
        winner.phongBan,
        winner.prizeName,
        formatDate(winner.time)
    ]);

    const csvContent = "\uFEFF" + [
        header,
        ...rows
    ].map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob(
        [csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Ket_qua_LuckyDraw_2027.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showMessage(
        "Đã xuất danh sách kết quả quay thưởng thành công.",
        "success"
    );
}

// =====================================================
// 21. ĐẶT LẠI CHƯƠNG TRÌNH
// =====================================================

function resetDrawData() {
    if (isDrawing || isWaitingNextDraw) {
        showMessage(
            "Vui lòng chờ lượt quay hiện tại hoàn tất trước khi đặt lại.",
            "warning"
        );
        return;
    }

    openResetConfirm();
}

function performResetDrawData() {
    if (isDrawing) {
        showMessage(
            "Không thể đặt lại khi đang quay thưởng.",
            "warning"
        );
        return;
    }

    clearTimeout(autoNextTimeout);
    clearTimeout(winnerMusicFallback);
    clearInterval(drawInterval);

    autoNextTimeout = null;
    winnerMusicFallback = null;
    drawInterval = null;

    stopAllAudio();

    // Đặt lại trạng thái
    prizes = [];
    winners = [];
    selectedPrizeId = null;
    currentDrawingEmployee = null;

    isDrawing = false;
    isWaitingNextDraw = false;

    // Xóa dữ liệu lưu
    localStorage.removeItem(STORAGE_KEY);

    // Dừng pháo hoa
    if (fireworksAnimation) {
        cancelAnimationFrame(fireworksAnimation);
        fireworksAnimation = null;
    }

    fireworksParticles = [];

    if (elements.fireworksCanvas) {
        const ctx = elements.fireworksCanvas.getContext("2d");

        if (ctx) {
            ctx.clearRect(
                0,
                0,
                elements.fireworksCanvas.width,
                elements.fireworksCanvas.height
            );
        }
    }

    // Đặt lại giao diện người trúng
    if (elements.winnerInfo) {
        elements.winnerInfo.textContent = "SẴN SÀNG CHƯA?";
    }

    if (elements.winnerDisplay) {
        elements.winnerDisplay.classList.remove("winner-pop");
    }

    if (elements.drawStatus) {
        elements.drawStatus.textContent =
            "Nhấn BẮT ĐẦU để quay và KẾT THÚC để công bố";
    }

    if (elements.startButton) {
        elements.startButton.disabled = true;
        elements.startButton.textContent = "ĐÃ HOÀN THÀNH";
    }

    if (elements.endButton) {
        elements.endButton.disabled = true;
    }

    renderAll();

    showMessage(
        "Chương trình đã được đặt lại thành công. Bạn có thể tạo giải thưởng mới!",
        "success"
    );
}

// =====================================================
// 22. HIỆU ỨNG PHÁO HOA
// =====================================================

function setupFireworksCanvas() {
    const canvas = elements.fireworksCanvas;

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    function resizeCanvas() {
        const ratio = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        canvas.width = window.innerWidth * ratio;
        canvas.height = window.innerHeight * ratio;

        canvas.style.width =
            window.innerWidth + "px";

        canvas.style.height =
            window.innerHeight + "px";

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
}

function createFirework(x, y) {
    const colors = [
        "#ffd36a",
        "#55b5ff",
        "#ff5364",
        "#ffffff",
        "#a78bfa",
        "#55e6a5"
    ];

    const color = colors[
        Math.floor(Math.random() * colors.length)
    ];

    for (let i = 0; i < 55; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 1.5;

        fireworksParticles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            size: Math.random() * 3 + 1,
            color
        });
    }
}

function launchFireworks() {
    const canvas = elements.fireworksCanvas;

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    fireworksParticles = [];

    const width = window.innerWidth;
    const height = window.innerHeight;

    createFirework(width * 0.25, height * 0.3);
    createFirework(width * 0.75, height * 0.3);
    createFirework(width * 0.5, height * 0.2);

    if (fireworksAnimation) {
        cancelAnimationFrame(fireworksAnimation);
    }

    const startTime = Date.now();
    const duration = 5000;

    function animate() {
        ctx.clearRect(0, 0, width, height);

        fireworksParticles.forEach(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;

            particle.vy += 0.035;
            particle.vx *= 0.99;
            particle.alpha -= 0.009;

            ctx.globalAlpha = Math.max(
                0,
                particle.alpha
            );

            ctx.fillStyle = particle.color;

            ctx.beginPath();

            ctx.arc(
                particle.x,
                particle.y,
                particle.size,
                0,
                Math.PI * 2
            );

            ctx.fill();
        });

        ctx.globalAlpha = 1;

        fireworksParticles = fireworksParticles.filter(
            particle => particle.alpha > 0
        );

        if (
            Date.now() - startTime < duration &&
            fireworksParticles.length > 0
        ) {
            fireworksAnimation =
                requestAnimationFrame(animate);
        } else {
            ctx.clearRect(0, 0, width, height);
            fireworksAnimation = null;
        }
    }

    fireworksAnimation = requestAnimationFrame(animate);
}

// =====================================================
// 23. GẮN SỰ KIỆN
// =====================================================

function setupEvents() {
    elements.drawNav?.addEventListener(
        "click",
        showDrawScreen
    );

    elements.adminNav?.addEventListener(
        "click",
        showAdminScreen
    );

    elements.startButton?.addEventListener(
        "click",
        startDraw
    );

    elements.endButton?.addEventListener(
        "click",
        finishDraw
    );

    elements.prizeForm?.addEventListener(
        "submit",
        addPrize
    );

    elements.toggleResultsButton?.addEventListener(
        "click",
        toggleResults
    );

    elements.employeeSearch?.addEventListener(
        "input",
        renderEmployeeList
    );

    elements.exportButton?.addEventListener(
        "click",
        exportResults
    );

    elements.resetButton?.addEventListener(
        "click",
        resetDrawData
    );

    elements.prizeList?.addEventListener("click", event => {
        const button = event.target.closest(
            "button[data-action]"
        );

        if (!button) return;

        const action = button.dataset.action;
        const prizeId = button.dataset.id;

        if (action === "select-prize") {
            selectPrize(prizeId);
        }

        if (action === "delete-prize") {
            deletePrize(prizeId);
        }
    });
}

// =====================================================
// 24. RENDER TOÀN BỘ GIAO DIỆN
// =====================================================

function renderAll() {
    renderEmployeeCount();
    renderCurrentPrize();
    renderPrizeList();
    renderResults();
    renderEmployeeList();
}

// =====================================================
// 25. KHỞI ĐỘNG CHƯƠNG TRÌNH
// =====================================================

function initializeLuckyDraw() {
    loadData();

    setupConfirmModal();
    setupEvents();
    setupAudio();
    setupFireworksCanvas();

    renderAll();

    if (employees.length === 0) {
        showMessage(
            "Chưa đọc được danh sách nhân viên. Hãy kiểm tra employees.js.",
            "error"
        );
    } else {
        showMessage(
            `Hệ thống đã sẵn sàng với ${employees.length} nhân viên.`,
            "success"
        );
    }

    if (elements.drawStatus) {
        elements.drawStatus.textContent =
            "Nhấn BẮT ĐẦU để quay và KẾT THÚC để công bố";
    }

    renderCurrentPrize();

    if (elements.endButton) {
        elements.endButton.disabled = true;
    }

    console.log("=================================");
    console.log("LUCKY DRAW 2027");
    console.log("Nhân viên:", employees.length);
    console.log("Giải thưởng:", prizes.length);
    console.log("Tổng số suất thưởng:", getTotalPrizeSlots());
    console.log("Đã trúng:", winners.length);
    console.log("Còn lại:", getAvailableEmployees().length);
    console.log("Chế độ quay: BẮT ĐẦU / KẾT THÚC");
    console.log("=================================");
}

document.addEventListener(
    "DOMContentLoaded",
    initializeLuckyDraw
);
