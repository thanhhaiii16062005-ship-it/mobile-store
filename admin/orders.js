
import { db } from "../js/firebase.js";

import {
    collection,
    getDocs,
    updateDoc,
    doc,
    orderBy,
    query
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let orders = [];

// ======================================
// CẤU HÌNH
// ======================================

const STATUSES = [
    "Chờ xác nhận",
    "Đã xác nhận",
    "Đang giao",
    "Đã giao",
    "Đã hủy"
];

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatPrice(price) {
    return Number(price || 0).toLocaleString("vi-VN") + " ₫";
}

function formatDate(timestamp) {
    if (!timestamp) return "Chưa xác định";

    try {
        const date = timestamp.toDate
            ? timestamp.toDate()
            : new Date(timestamp);

        if (Number.isNaN(date.getTime())) {
            return "Chưa xác định";
        }

        return date.toLocaleString("vi-VN");
    } catch {
        return "Chưa xác định";
    }
}

function getStatusClass(status) {
    const classes = {
        "Chờ xác nhận": "pending",
        "Đã xác nhận": "confirmed",
        "Đang giao": "shipping",
        "Đã giao": "completed",
        "Đã hủy": "cancelled"
    };

    return classes[status] || "pending";
}

// ======================================
// CSS GIAO DIỆN
// ======================================

function injectOrderStyles() {
    if (document.getElementById("professionalOrderStyles")) return;

    const style = document.createElement("style");
    style.id = "professionalOrderStyles";

    style.textContent = `
        .admin-page {
            min-height: 75vh;
            padding: 42px 0 70px;
            background: #f7f7f5;
        }

        .admin-page .container {
            max-width: 1320px;
        }

        .admin-page .page-heading {
            margin-bottom: 35px;
            text-align: left;
        }

        .admin-page .page-heading p {
            color: #a7833d;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: 2px;
        }

        .admin-page .page-heading h1 {
            margin: 10px 0;
            font-size: 32px;
            font-weight: 750;
            color: #171717;
        }

        .admin-page .page-heading span {
            color: #777;
            font-size: 14px;
        }

        .order-statistics {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 18px;
            margin-bottom: 28px;
        }

        .order-stat-card {
            padding: 23px;
            background: #fff;
            border: 1px solid #eceae5;
            border-radius: 14px;
            box-shadow: 0 3px 12px rgba(0,0,0,.025);
            transition: .2s ease;
        }

        .order-stat-card:hover {
            transform: translateY(-3px);
            box-shadow: 0 8px 22px rgba(0,0,0,.06);
        }

        .order-stat-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
        }

        .order-stat-label {
            color: #777;
            font-size: 13px;
            font-weight: 500;
        }

        .order-stat-icon {
            width: 38px;
            height: 38px;
            display: grid;
            place-items: center;
            background: #f7f2e7;
            color: #a7833d;
            border-radius: 10px;
            font-size: 17px;
        }

        .order-stat-number {
            display: block;
            margin-top: 16px;
            font-size: 29px;
            font-weight: 750;
            color: #171717;
        }

        .order-stat-note {
            margin-top: 5px;
            color: #999;
            font-size: 12px;
        }

        .admin-page .admin-form-card,
        .admin-page .admin-table-card {
            background: #fff;
            border: 1px solid #eceae5;
            border-radius: 15px;
            padding: 26px;
            margin-bottom: 24px;
            box-shadow: 0 3px 15px rgba(0,0,0,.025);
        }

        .admin-section-title {
            margin-bottom: 22px;
        }

        .admin-section-title > div > p {
            color: #a7833d;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.5px;
            margin-bottom: 7px;
        }

        .admin-section-title h2 {
            color: #171717;
            font-size: 21px;
            font-weight: 700;
            margin: 0;
        }

        .admin-filter-row {
            display: grid;
            grid-template-columns: minmax(0, 2fr) minmax(220px, 1fr);
            gap: 20px;
            align-items: end;
        }

        .admin-filter-row .form-group {
            margin: 0;
        }

        .admin-filter-row label {
            display: block;
            margin-bottom: 9px;
            font-size: 13px;
            font-weight: 600;
            color: #444;
        }

        .admin-filter-row input,
        .admin-filter-row select {
            width: 100%;
            height: 49px;
            padding: 0 15px;
            border: 1px solid #e5e3df;
            border-radius: 9px;
            background: #fff;
            color: #222;
            font-size: 14px;
            outline: none;
            transition: .2s;
        }

        .admin-filter-row input:focus,
        .admin-filter-row select:focus {
            border-color: #b99a5b;
            box-shadow: 0 0 0 3px rgba(185,154,91,.12);
        }

        .order-list-heading {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            margin-bottom: 20px;
        }

        .order-result-count {
            color: #777;
            font-size: 13px;
        }

        .admin-order-table {
            width: 100%;
            overflow-x: auto;
            border: 1px solid #eee;
            border-radius: 11px;
        }

        .admin-order-table table {
            width: 100%;
            min-width: 950px;
            border-collapse: collapse;
            background: #fff;
        }

        .admin-order-table th {
            padding: 17px 16px;
            background: #f8f7f4;
            color: #555;
            text-align: left;
            font-size: 12px;
            font-weight: 700;
            white-space: nowrap;
        }

        .admin-order-table td {
            padding: 17px 16px;
            border-top: 1px solid #f0efec;
            color: #444;
            font-size: 13px;
            vertical-align: middle;
        }

        .admin-order-table tbody tr {
            transition: background .2s;
        }

        .admin-order-table tbody tr:hover {
            background: #fcfbf8;
        }

        .order-code {
            color: #171717;
            font-weight: 750;
            white-space: nowrap;
        }

        .order-customer {
            color: #222;
            font-weight: 600;
        }

        .order-phone {
            color: #777;
            white-space: nowrap;
        }

        .order-price {
            color: #a7833d;
            font-weight: 750;
            white-space: nowrap;
        }

        .order-status-select {
            min-width: 145px;
            padding: 9px 28px 9px 11px;
            border: 1px solid #e7e3da;
            border-radius: 8px;
            background: #fff;
            color: #444;
            font-size: 12px;
            outline: none;
            cursor: pointer;
        }

        .order-status-select:focus {
            border-color: #b99a5b;
        }

        .order-date {
            min-width: 125px;
            color: #777;
            line-height: 1.5;
        }

        .admin-action-btn {
            padding: 9px 15px;
            background: #191919;
            color: #fff;
            border: none;
            border-radius: 8px;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: .2s;
            white-space: nowrap;
        }

        .admin-action-btn:hover {
            background: #a7833d;
            transform: translateY(-1px);
        }

        .order-status-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 10px;
            border-radius: 20px;
            font-size: 11px;
            font-weight: 650;
            white-space: nowrap;
        }

        .order-status-badge::before {
            content: "";
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: currentColor;
        }

        .order-status-badge.pending {
            color: #986b16;
            background: #fff5dc;
        }

        .order-status-badge.confirmed {
            color: #3867a6;
            background: #edf4ff;
        }

        .order-status-badge.shipping {
            color: #8055a4;
            background: #f4edfa;
        }

        .order-status-badge.completed {
            color: #27744d;
            background: #eaf7ef;
        }

        .order-status-badge.cancelled {
            color: #a74444;
            background: #fff0f0;
        }

        .order-loading,
        .order-empty {
            padding: 55px 20px;
            text-align: center;
            color: #888;
            font-size: 14px;
        }

        .order-detail-modal {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
            background: rgba(0,0,0,.58);
            backdrop-filter: blur(4px);
        }

        .order-detail-box {
            width: 100%;
            max-width: 680px;
            max-height: 88vh;
            overflow-y: auto;
            padding: 28px;
            background: #fff;
            border-radius: 17px;
            box-shadow: 0 20px 60px rgba(0,0,0,.2);
        }

        .order-detail-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            padding-bottom: 20px;
            border-bottom: 1px solid #eee;
        }

        .order-detail-header p {
            margin: 0 0 7px;
            color: #a7833d;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 1.5px;
        }

        .order-detail-header h2 {
            margin: 0;
            color: #171717;
            font-size: 22px;
        }

        .order-detail-close {
            width: 37px;
            height: 37px;
            border: 1px solid #eee;
            border-radius: 9px;
            background: #fff;
            color: #555;
            font-size: 19px;
            cursor: pointer;
        }

        .order-detail-close:hover {
            background: #f5f2eb;
        }

        .order-detail-info {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 0 22px;
            padding: 20px 0;
        }

        .order-detail-info p {
            margin: 0;
            padding: 11px 0;
            border-bottom: 1px solid #f2f1ee;
            font-size: 13px;
            line-height: 1.6;
            overflow-wrap: anywhere;
        }

        .order-detail-info strong {
            color: #222;
        }

        .order-detail-products h3 {
            margin: 5px 0 15px;
            font-size: 16px;
        }

        .order-detail-item {
            display: flex;
            justify-content: space-between;
            gap: 15px;
            padding: 15px 0;
            border-bottom: 1px solid #eee;
            font-size: 13px;
        }

        .order-detail-item strong {
            color: #222;
        }

        .order-detail-item span {
            display: inline-block;
            margin-top: 6px;
            color: #888;
        }

        .order-detail-total {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            margin-top: 20px;
            padding: 18px;
            background: #f8f6f0;
            border-radius: 10px;
            font-weight: 600;
        }

        .order-detail-total strong {
            color: #a7833d;
            font-size: 21px;
        }

        @media(max-width: 900px) {
            .order-statistics {
                grid-template-columns: repeat(2, 1fr);
            }
        }

        @media(max-width: 600px) {
            .admin-page {
                padding: 25px 0 45px;
            }

            .admin-page .page-heading h1 {
                font-size: 25px;
            }

            .admin-page .admin-form-card,
            .admin-page .admin-table-card {
                padding: 17px;
            }

            .admin-filter-row {
                grid-template-columns: 1fr;
                gap: 15px;
            }

            .order-stat-card {
                padding: 16px;
            }

            .order-stat-number {
                font-size: 24px;
            }

            .order-stat-label {
                font-size: 12px;
            }

            .order-detail-box {
                padding: 19px;
            }

            .order-detail-info {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(style);
}

// ======================================
// TẠO KHU VỰC THỐNG KÊ
// ======================================

function createStatistics() {
    const heading = document.querySelector(".admin-page .page-heading");

    if (!heading || document.getElementById("orderStatistics")) return;

    heading.insertAdjacentHTML("afterend", `
        <section class="order-statistics" id="orderStatistics">

            <div class="order-stat-card">
                <div class="order-stat-top">
                    <span class="order-stat-label">Tổng đơn hàng</span>
                    <span class="order-stat-icon">▤</span>
                </div>
                <strong class="order-stat-number" id="statTotal">0</strong>
                <p class="order-stat-note">Tất cả đơn hàng</p>
            </div>

            <div class="order-stat-card">
                <div class="order-stat-top">
                    <span class="order-stat-label">Chờ xác nhận</span>
                    <span class="order-stat-icon">◷</span>
                </div>
                <strong class="order-stat-number" id="statPending">0</strong>
                <p class="order-stat-note">Đơn cần xử lý</p>
            </div>

            <div class="order-stat-card">
                <div class="order-stat-top">
                    <span class="order-stat-label">Đang giao</span>
                    <span class="order-stat-icon">♧</span>
                </div>
                <strong class="order-stat-number" id="statShipping">0</strong>
                <p class="order-stat-note">Đơn đang vận chuyển</p>
            </div>

            <div class="order-stat-card">
                <div class="order-stat-top">
                    <span class="order-stat-label">Đã giao</span>
                    <span class="order-stat-icon">✓</span>
                </div>
                <strong class="order-stat-number" id="statCompleted">0</strong>
                <p class="order-stat-note">Đơn hoàn thành</p>
            </div>

        </section>
    `);
}

function updateStatistics() {
    const counts = {
        total: orders.length,
        pending: orders.filter(o => (o.status || "Chờ xác nhận") === "Chờ xác nhận").length,
        shipping: orders.filter(o => o.status === "Đang giao").length,
        completed: orders.filter(o => o.status === "Đã giao").length
    };

    document.getElementById("statTotal").textContent = counts.total;
    document.getElementById("statPending").textContent = counts.pending;
    document.getElementById("statShipping").textContent = counts.shipping;
    document.getElementById("statCompleted").textContent = counts.completed;
}

// ======================================
// TẢI ĐƠN HÀNG
// ======================================

async function loadOrders() {
    const orderList = document.getElementById("orderList");

    if (!orderList) return;

    orderList.innerHTML = `
        <div class="order-loading">Đang tải dữ liệu đơn hàng...</div>
    `;

    try {
        let snapshot;

        try {
            const ordersQuery = query(
                collection(db, "orders"),
                orderBy("createdAt", "desc")
            );

            snapshot = await getDocs(ordersQuery);
        } catch (error) {
            console.warn("Thử tải đơn hàng không sắp xếp:", error);

            snapshot = await getDocs(collection(db, "orders"));
        }

        orders = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        orders.sort((a, b) => {
            const getTime = value => {
                if (!value) return 0;
                if (value.toMillis) return value.toMillis();

                const date = new Date(value);
                return Number.isNaN(date.getTime()) ? 0 : date.getTime();
            };

            return getTime(b.createdAt) - getTime(a.createdAt);
        });

        console.log("Đã tải", orders.length, "đơn hàng");

        updateStatistics();
        filterOrders();

    } catch (error) {
        console.error("Lỗi tải đơn hàng:", error);

        orderList.innerHTML = `
            <div class="order-empty">
                Không thể tải đơn hàng. Vui lòng kiểm tra kết nối Firebase.
                <br><br>
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}

// ======================================
// HIỂN THỊ BẢNG ĐƠN HÀNG
// ======================================

function renderOrders(orderData) {
    const orderList = document.getElementById("orderList");

    if (!orderList) return;

    const oldCount = document.getElementById("orderResultCount");

    if (oldCount) {
        oldCount.textContent = `Hiển thị ${orderData.length} / ${orders.length} đơn hàng`;
    }

    if (!orderData.length) {
        orderList.innerHTML = `
            <div class="order-empty">
                Không tìm thấy đơn hàng phù hợp.
            </div>
        `;
        return;
    }

    orderList.innerHTML = `
        <div class="admin-order-table">
            <table>
                <thead>
                    <tr>
                        <th>Mã đơn hàng</th>
                        <th>Khách hàng</th>
                        <th>Số điện thoại</th>
                        <th>Tổng tiền</th>
                        <th>Trạng thái</th>
                        <th>Ngày đặt</th>
                        <th>Thao tác</th>
                    </tr>
                </thead>

                <tbody>
                    ${orderData.map(order => {
                        const status = order.status || "Chờ xác nhận";
                        const statusClass = getStatusClass(status);

                        return `
                            <tr>
                                <td>
                                    <span class="order-code">
                                        ${escapeHTML(order.orderCode || order.id)}
                                    </span>
                                </td>

                                <td>
                                    <span class="order-customer">
                                        ${escapeHTML(order.customerName || "Không có")}
                                    </span>
                                </td>

                                <td>
                                    <span class="order-phone">
                                        ${escapeHTML(order.phone || "Không có")}
                                    </span>
                                </td>

                                <td>
                                    <strong class="order-price">
                                        ${formatPrice(order.total)}
                                    </strong>
                                </td>

                                <td>
                                    <div style="margin-bottom:7px">
                                        <span class="order-status-badge ${statusClass}">
                                            ${escapeHTML(status)}
                                        </span>
                                    </div>

                                    <select
                                        class="order-status-select"
                                        onchange="changeOrderStatus('${escapeHTML(order.id)}', this.value)"
                                        aria-label="Cập nhật trạng thái đơn hàng"
                                    >
                                        ${STATUSES.map(item => `
                                            <option
                                                value="${item}"
                                                ${status === item ? "selected" : ""}
                                            >
                                                ${item}
                                            </option>
                                        `).join("")}
                                    </select>
                                </td>

                                <td>
                                    <span class="order-date">
                                        ${escapeHTML(formatDate(order.createdAt))}
                                    </span>
                                </td>

                                <td>
                                    <button
                                        class="admin-action-btn"
                                        onclick="viewOrder('${escapeHTML(order.id)}')"
                                    >
                                        Xem chi tiết
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}

// ======================================
// CẬP NHẬT TRẠNG THÁI
// ======================================

window.changeOrderStatus = async function(orderId, newStatus) {
    if (!STATUSES.includes(newStatus)) {
        alert("Trạng thái không hợp lệ.");
        return;
    }

    const order = orders.find(item => item.id === orderId);

    if (!order) return;

    const oldStatus = order.status || "Chờ xác nhận";

    if (oldStatus === newStatus) return;

    try {
        await updateDoc(
            doc(db, "orders", orderId),
            { status: newStatus }
        );

        order.status = newStatus;

        updateStatistics();
        filterOrders();

        alert("Đã cập nhật trạng thái đơn hàng!");

    } catch (error) {
        console.error("Lỗi cập nhật trạng thái:", error);

        alert("Không thể cập nhật trạng thái. Vui lòng kiểm tra quyền Firebase.");

        filterOrders();
    }
};

// ======================================
// CHI TIẾT ĐƠN HÀNG
// ======================================

window.viewOrder = function(orderId) {
    const order = orders.find(item => item.id === orderId);

    if (!order) {
        alert("Không tìm thấy đơn hàng.");
        return;
    }

    // Đóng cửa sổ cũ nếu đang mở
    document.querySelector(".order-detail-modal")?.remove();

    const items = Array.isArray(order.items) ? order.items : [];

    const itemsHTML = items.length
        ? items.map(item => `
            <div class="order-detail-item">
                <div>
                    <strong>${escapeHTML(item.name || "Sản phẩm")}</strong>
                    <br>
                    <span>
                        Số lượng: ${Number(item.quantity || 1)}
                        × ${formatPrice(item.price)}
                    </span>
                </div>

                <strong>
                    ${formatPrice(Number(item.price || 0) * Number(item.quantity || 1))}
                </strong>
            </div>
        `).join("")
        : `<p>Không có thông tin sản phẩm.</p>`;

    const modal = document.createElement("div");
    modal.className = "order-detail-modal";

    modal.innerHTML = `
        <div class="order-detail-box">

            <div class="order-detail-header">
                <div>
                    <p>ORDER DETAIL</p>
                    <h2>Chi tiết đơn hàng</h2>
                </div>

                <button class="order-detail-close" aria-label="Đóng">
                    ×
                </button>
            </div>

            <div class="order-detail-info">

                <p>
                    <strong>Mã đơn hàng</strong><br>
                    ${escapeHTML(order.orderCode || order.id)}
                </p>

                <p>
                    <strong>Khách hàng</strong><br>
                    ${escapeHTML(order.customerName || "Không có")}
                </p>

                <p>
                    <strong>Số điện thoại</strong><br>
                    ${escapeHTML(order.phone || "Không có")}
                </p>

                <p>
                    <strong>Ngày đặt</strong><br>
                    ${escapeHTML(formatDate(order.createdAt))}
                </p>

                <p>
                    <strong>Địa chỉ nhận hàng</strong><br>
                    ${escapeHTML(order.address || "Không có")}
                </p>

                <p>
                    <strong>Thanh toán</strong><br>
                    ${escapeHTML(order.paymentMethod || "Không có")}
                </p>

                <p>
                    <strong>Trạng thái</strong><br>
                    ${escapeHTML(order.status || "Chờ xác nhận")}
                </p>

                <p>
                    <strong>Ghi chú</strong><br>
                    ${escapeHTML(order.note || "Không có")}
                </p>

            </div>

            <div class="order-detail-products">
                <h3>Sản phẩm trong đơn</h3>
                ${itemsHTML}
            </div>

            <div class="order-detail-total">
                <span>Tổng thanh toán</span>
                <strong>${formatPrice(order.total)}</strong>
            </div>

        </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector(".order-detail-close").addEventListener("click", () => {
        modal.remove();
    });

    modal.addEventListener("click", event => {
        if (event.target === modal) modal.remove();
    });

    function handleEscape(event) {
        if (event.key === "Escape") {
            modal.remove();
            document.removeEventListener("keydown", handleEscape);
        }
    }

    document.addEventListener("keydown", handleEscape);
};

// ======================================
// TÌM KIẾM VÀ LỌC
// ======================================

function filterOrders() {
    const searchInput = document.getElementById("orderSearch");
    const statusFilter = document.getElementById("statusFilter");

    const keyword = (searchInput?.value || "").toLowerCase().trim();
    const status = statusFilter?.value || "all";

    const filtered = orders.filter(order => {
        const orderCode = String(order.orderCode || order.id || "").toLowerCase();
        const customer = String(order.customerName || "").toLowerCase();
        const phone = String(order.phone || "").toLowerCase();
        const currentStatus = order.status || "Chờ xác nhận";

        const matchKeyword =
            orderCode.includes(keyword) ||
            customer.includes(keyword) ||
            phone.includes(keyword);

        const matchStatus =
            status === "all" || currentStatus === status;

        return matchKeyword && matchStatus;
    });

    renderOrders(filtered);
}

// ======================================
// KHỞI ĐỘNG
// ======================================

document.addEventListener("DOMContentLoaded", () => {
    injectOrderStyles();
    createStatistics();

    const orderList = document.getElementById("orderList");

    if (orderList) {
        const tableCard = orderList.closest(".admin-table-card");

        if (tableCard && !document.getElementById("orderResultCount")) {
            const heading = tableCard.querySelector(".admin-section-title");

            if (heading) {
                heading.insertAdjacentHTML(
                    "afterend",
                    `<div class="order-list-heading">
                        <span class="order-result-count" id="orderResultCount">
                            Đang tải...
                        </span>
                    </div>`
                );
            }
        }
    }

    document.getElementById("orderSearch")
        ?.addEventListener("input", filterOrders);

    document.getElementById("statusFilter")
        ?.addEventListener("change", filterOrders);

    loadOrders();
});
