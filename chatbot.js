
import { db } from "./js/firebase.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

// ========================================
// HHHMOBILE STORE - CUSTOMER CHATBOT
// ========================================

(function () {

    let products = [];
    let loadingProducts = null;

    const chatbotHTML = `
        <div id="chatbot-container">

            <button id="chatbot-toggle" type="button">
                <span class="chatbot-icon">💬</span>
                <span class="chatbot-badge">1</span>
            </button>

            <div id="chatbot-box">

                <div class="chatbot-header">
                    <div class="chatbot-header-info">
                        <div class="chatbot-avatar">🤖</div>
                        <div>
                            <strong>Mobile Store AI</strong>
                            <span>● Đang hoạt động</span>
                        </div>
                    </div>

                    <button id="chatbot-close" type="button">×</button>
                </div>

                <div id="chatbot-messages">

                    <div class="chatbot-message bot">
                        <div class="message-avatar">🤖</div>
                        <div class="message-content">
                            Xin chào! 👋<br>
                            Mình là trợ lý tư vấn của
                            <strong>HHHMOBILE STORE</strong>.<br><br>

                            Mình có thể giúp bạn:
                            <br>📱 Tư vấn điện thoại
                            <br>💰 Tìm sản phẩm theo ngân sách
                            <br>🔎 Tìm điện thoại theo thương hiệu
                            <br>📦 Hỗ trợ đơn hàng
                            <br>🚚 Thông tin giao hàng
                            <br>🛠️ Chính sách bảo hành

                            <br><br>
                            Bạn cần mình hỗ trợ gì nào?
                        </div>
                    </div>

                </div>

                <div class="chatbot-quick">

                    <button type="button"
                        data-question="Tư vấn điện thoại cho tôi">
                        📱 Tư vấn điện thoại
                    </button>

                    <button type="button"
                        data-question="Tìm điện thoại dưới 10 triệu">
                        💰 Dưới 10 triệu
                    </button>

                    <button type="button"
                        data-question="Tìm điện thoại Samsung">
                        📱 Samsung
                    </button>

                </div>

                <form id="chatbot-form">

                    <input
                        type="text"
                        id="chatbot-input"
                        placeholder="Nhập câu hỏi..."
                        autocomplete="off"
                    >

                    <button type="submit" id="chatbot-send">
                        ➤
                    </button>

                </form>

            </div>
        </div>
    `;


    // ========================================
    // KHỞI TẠO CHATBOT
    // ========================================

    function initChatbot() {

        if (!document.body) return;

        if (document.getElementById("chatbot-container")) return;

        document.body.insertAdjacentHTML("beforeend", chatbotHTML);

        const toggle = document.getElementById("chatbot-toggle");
        const close = document.getElementById("chatbot-close");
        const box = document.getElementById("chatbot-box");
        const form = document.getElementById("chatbot-form");
        const input = document.getElementById("chatbot-input");
        const messages = document.getElementById("chatbot-messages");
        const badge = document.querySelector(".chatbot-badge");


        // Tải sản phẩm từ Firebase

        loadProducts();


        // Mở chatbot

        toggle.addEventListener("click", function () {

            box.classList.add("active");
            badge.style.display = "none";

            setTimeout(() => input.focus(), 200);

        });


        // Đóng chatbot

        close.addEventListener("click", function () {

            box.classList.remove("active");

        });


        // Gửi câu hỏi

        form.addEventListener("submit", async function (event) {

            event.preventDefault();

            const message = input.value.trim();

            if (!message) return;

            input.value = "";

            await sendUserMessage(message);

        });


        // Câu hỏi nhanh

        document.querySelectorAll(".chatbot-quick button")
            .forEach(button => {

                button.addEventListener("click", function () {

                    sendUserMessage(button.dataset.question);

                });

            });


        // ========================================
        // TẢI SẢN PHẨM FIREBASE
        // ========================================

        async function loadProducts() {

            if (loadingProducts) return loadingProducts;

            loadingProducts = (async () => {

                try {

                    const snapshot = await getDocs(
                        collection(db, "products")
                    );

                    products = snapshot.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));

                    console.log(
                        "Chatbot đã tải",
                        products.length,
                        "sản phẩm từ Firebase"
                    );

                    return products;

                } catch (error) {

                    console.error(
                        "Lỗi tải sản phẩm chatbot:",
                        error
                    );

                    loadingProducts = null;

                    return [];

                }

            })();

            return loadingProducts;

        }


        // ========================================
        // TIỆN ÍCH XỬ LÝ DỮ LIỆU
        // ========================================

        function normalize(text) {

            return String(text || "")
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/đ/g, "d")
                .trim();

        }


        function escapeHTML(text) {

            return String(text ?? "").replace(
                /[&<>"']/g,
                char => ({
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#039;"
                })[char]
            );

        }


        function getProductName(product) {

            return product.name ||
                product.productName ||
                product.title ||
                product.tenSanPham ||
                "Sản phẩm chưa có tên";

        }


        function getProductPrice(product) {

            const value =
                product.price ??
                product.salePrice ??
                product.gia ??
                product.giaBan ??
                0;

            if (typeof value === "number") return value;

            return Number(
                String(value).replace(/[^\d]/g, "")
            ) || 0;

        }


        function getProductBrand(product) {

            return product.brand ||
                product.productBrand ||
                product.thuongHieu ||
                product.category ||
                "";

        }


        function formatPrice(price) {

            return Number(price).toLocaleString("vi-VN") + " ₫";

        }


        // ========================================
        // NHẬN DIỆN NGÂN SÁCH
        // ========================================

        function extractBudget(message) {

            const text = normalize(message);

            // Ví dụ: 15 triệu, 10tr, 12.5 triệu

            const millionMatch = text.match(
                /(\d+(?:[.,]\d+)?)\s*(trieu|tr)\b/
            );

            if (millionMatch) {

                return Math.round(
                    Number(millionMatch[1].replace(",", ".")) *
                    1000000
                );

            }

            // Ví dụ: 15.000.000 hoặc 15000000

            const fullMatch = text.match(
                /\b\d{1,3}(?:[.,]\d{3})+\b|\b\d{7,}\b/
            );

            if (fullMatch) {

                return Number(
                    fullMatch[0].replace(/[.,]/g, "")
                );

            }

            return null;

        }


        // ========================================
        // TÌM THƯƠNG HIỆU
        // ========================================

        function findBrand(message) {

            const text = normalize(message);

            const brands = [
                "Apple",
                "Samsung",
                "Xiaomi",
                "OPPO",
                "Vivo",
                "Realme",
                "Honor",
                "Nokia",
                "Huawei",
                "OnePlus",
                "Google Pixel"
            ];

            return brands.find(brand =>
                text.includes(normalize(brand))
            ) || null;

        }


        // ========================================
        // HIỂN THỊ TIN NHẮN
        // ========================================

        function addMessage(message, type) {

            const element = document.createElement("div");

            element.className = "chatbot-message " + type;

            if (type === "bot") {

                element.innerHTML = `
                    <div class="message-avatar">🤖</div>
                    <div class="message-content">${message}</div>
                `;

            } else {

                const content = document.createElement("div");

                content.className = "message-content";
                content.textContent = message;

                element.appendChild(content);

            }

            messages.appendChild(element);

            messages.scrollTop = messages.scrollHeight;

        }


        function showTyping() {

            const typing = document.createElement("div");

            typing.id = "chatbot-typing";

            typing.innerHTML = `
                <div class="message-avatar">🤖</div>
                <div class="typing-content">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            `;

            messages.appendChild(typing);

            messages.scrollTop = messages.scrollHeight;

        }


        function removeTyping() {

            document.getElementById("chatbot-typing")?.remove();

        }


        // ========================================
        // GỬI TIN NHẮN
        // ========================================

        async function sendUserMessage(message) {

            addMessage(message, "user");

            showTyping();

            try {

                const answer = await getBotAnswer(message);

                removeTyping();

                addMessage(answer, "bot");

            } catch (error) {

                console.error(error);

                removeTyping();

                addMessage(
                    "Xin lỗi, hiện tại mình gặp sự cố. Bạn thử lại nhé!",
                    "bot"
                );

            }

        }


        // ========================================
        // GỢI Ý SẢN PHẨM
        // ========================================

        function recommendProducts(list, budget = null) {

            if (!list.length) {

                return `
                    Hiện tại mình chưa tìm thấy sản phẩm phù hợp
                    trong danh sách sản phẩm của cửa hàng.
                    <br><br>
                    Bạn có thể thử lại sau nhé!
                `;

            }

            let answer = "";

            list.forEach((product, index) => {

                const name = escapeHTML(getProductName(product));

                const price = getProductPrice(product);

                const brand = escapeHTML(getProductBrand(product));

                answer += `
                    <div style="
                        padding:12px 0;
                        border-bottom:1px solid #ddd;
                    ">

                        <strong>${index + 1}. ${name}</strong>

                        <br>
                        🏷️ Thương hiệu: ${brand || "Chưa cập nhật"}

                        <br>
                        💰 Giá:
                        <strong style="color:#d4ad61">
                            ${formatPrice(price)}
                        </strong>

                        <br><br>

                        <a href="product-detail.html?id=${encodeURIComponent(product.id)}"
                           style="
                               display:inline-block;
                               padding:8px 14px;
                               background:#d4ad61;
                               color:#111;
                               border-radius:20px;
                               text-decoration:none;
                               font-weight:bold;
                           ">
                            Xem sản phẩm
                        </a>

                    </div>
                `;

            });

            return answer;

        }


        // ========================================
        // XỬ LÝ CÂU HỎI
        // ========================================

        async function getBotAnswer(message) {

            const text = normalize(message);

            const budget = extractBudget(message);

            const brand = findBrand(message);


            // Tải dữ liệu mới nhất nếu chưa có

            if (!products.length) {

                await loadProducts();

            }


            // 1. Tìm sản phẩm theo ngân sách

            if (
                budget !== null &&
                (
                    text.includes("mua") ||
                    text.includes("dien thoai") ||
                    text.includes("san pham") ||
                    text.includes("gia") ||
                    text.includes("trieu") ||
                    text.includes("tr") ||
                    text.includes("co") ||
                    text.includes("duoi") ||
                    text.includes("tam") ||
                    text.includes("ngan sach")
                )
            ) {

                const suitable = products
                    .filter(product => {

                        const price = getProductPrice(product);

                        return price > 0 && price <= budget;

                    })
                    .sort((a, b) =>
                        getProductPrice(b) - getProductPrice(a)
                    )
                    .slice(0, 5);

                if (!suitable.length) {

                    return `
                        💰 Mình chưa tìm thấy sản phẩm nào
                        có giá dưới
                        <strong>${formatPrice(budget)}</strong>.
                        <br><br>
                        Bạn có thể tăng ngân sách để có thêm lựa chọn nhé!
                    `;

                }

                return `
                    💰 Với ngân sách
                    <strong>${formatPrice(budget)}</strong>,
                    mình tìm được ${suitable.length} sản phẩm phù hợp:
                    <br><br>
                    ${recommendProducts(suitable, budget)}
                `;

            }


            // 2. Tìm theo thương hiệu

            if (
                brand &&
                (
                    text.includes("tim") ||
                    text.includes("mua") ||
                    text.includes("dien thoai") ||
                    text.includes("san pham") ||
                    text.includes("gia") ||
                    text.includes("tu van")
                )
            ) {

                const result = products.filter(product => {

                    return normalize(getProductBrand(product))
                        .includes(normalize(brand));

                }).slice(0, 5);

                if (!result.length) {

                    return `
                        Hiện tại mình chưa tìm thấy sản phẩm
                        thuộc thương hiệu <strong>${brand}</strong>.
                        <br><br>
                        Bạn có thể xem các sản phẩm khác tại cửa hàng nhé!
                    `;

                }

                return `
                    📱 Đây là những sản phẩm
                    <strong>${brand}</strong>
                    đang có tại cửa hàng:
                    <br><br>
                    ${recommendProducts(result)}
                `;

            }


            // 3. Hỏi về tư vấn điện thoại

            if (
                text.includes("tu van") ||
                text.includes("dien thoai nao") ||
                text.includes("mua dien thoai") ||
                text.includes("chon dien thoai")
            ) {

                return `
                    📱 Mình sẽ giúp bạn chọn điện thoại phù hợp!
                    <br><br>
                    Bạn hãy cho mình biết ngân sách nhé.
                    <br><br>
                    Ví dụ:
                    <br>💰 5 triệu
                    <br>💰 10 triệu
                    <br>💰 15 triệu
                    <br>💰 20 triệu
                `;

            }


            // 4. Xem tất cả sản phẩm

            if (
                text.includes("san pham") ||
                text.includes("dien thoai") ||
                text.includes("co nhung may") ||
                text.includes("danh sach")
            ) {

                return `
                    📱 Hiện tại cửa hàng có
                    <strong>${products.length}</strong>
                    sản phẩm.
                    <br><br>
                    ${recommendProducts(products.slice(0, 5))}
                    <br>
                    <a href="products.html">Xem tất cả sản phẩm →</a>
                `;

            }


            // 5. Đơn hàng

            if (
                text.includes("don hang") ||
                text.includes("dat hang") ||
                text.includes("order")
            ) {

                return `
                    📦 Bạn có thể theo dõi đơn hàng
                    tại trang <strong>Đơn hàng</strong>.
                    <br><br>
                    <a href="orders.html">Đi đến trang đơn hàng →</a>
                    <br><br>
                    Nếu cần hỗ trợ, hãy cung cấp mã đơn hàng nhé!
                `;

            }


            // 6. Thanh toán

            if (
                text.includes("thanh toan") ||
                text.includes("payment")
            ) {

                return `
                    💳 Bạn có thể xem các phương thức thanh toán
                    được cung cấp tại bước đặt hàng.
                    <br><br>
                    Nếu cần hướng dẫn, hãy liên hệ cửa hàng nhé!
                `;

            }


            // 7. Giao hàng

            if (
                text.includes("giao hang") ||
                text.includes("ship") ||
                text.includes("van chuyen")
            ) {

                return `
                    🚚 Bạn hãy cung cấp chính xác địa chỉ
                    và số điện thoại khi đặt hàng.
                    <br><br>
                    Bạn có thể theo dõi tình trạng giao hàng
                    tại mục Đơn hàng.
                `;

            }


            // 8. Bảo hành

            if (
                text.includes("bao hanh") ||
                text.includes("bao tri")
            ) {

                return `
                    🛠️ Chính sách bảo hành có thể khác nhau
                    tùy từng sản phẩm.
                    <br><br>
                    Bạn hãy kiểm tra thông tin bảo hành
                    trên sản phẩm hoặc liên hệ cửa hàng để được hỗ trợ.
                `;

            }


            // 9. Giá rẻ

            if (
                text.includes("gia re") ||
                text.includes("re nhat") ||
                text.includes("san pham re")
            ) {

                const cheapest = products
                    .filter(product => getProductPrice(product) > 0)
                    .sort((a, b) =>
                        getProductPrice(a) - getProductPrice(b)
                    )
                    .slice(0, 5);

                return `
                    💰 Đây là những sản phẩm có giá thấp nhất
                    trong cửa hàng:
                    <br><br>
                    ${recommendProducts(cheapest)}
                `;

            }


            // 10. Chào hỏi

            if (
                text.includes("xin chao") ||
                text.includes("hello") ||
                text === "chao" ||
                text.includes("chao ban")
            ) {

                return `
                    Xin chào bạn! 👋
                    <br><br>
                    Mình có thể giúp bạn tìm điện thoại,
                    tư vấn theo ngân sách hoặc hỗ trợ đơn hàng.
                    <br><br>
                    Bạn đang muốn tìm điện thoại khoảng bao nhiêu tiền?
                `;

            }


            // 11. Câu hỏi không nhận diện

            return `
                🤖 Mình có thể hỗ trợ bạn những nội dung sau:
                <br><br>
                📱 Tư vấn điện thoại
                <br>💰 Tìm điện thoại theo ngân sách
                <br>🏷️ Tìm theo thương hiệu
                <br>📦 Kiểm tra đơn hàng
                <br>🚚 Thông tin giao hàng
                <br>🛠️ Chính sách bảo hành
                <br><br>
                Bạn thử hỏi cụ thể hơn nhé!
            `;

        }

    }


    // ========================================
    // KHỞI ĐỘNG
    // ========================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initChatbot
        );

    } else {

        initChatbot();

    }

})();
