
import { db, auth } from "../js/firebase.js";

import {
    collection,
    getDocs,
    getDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";


// ========================================
// BIẾN TOÀN CỤC
// ========================================

let products = [];
let categories = [];

let editingProductId = null;
let deletingProductId = null;
let currentUserIsAdmin = false;


// ========================================
// DOM ELEMENTS
// ========================================

const productTableBody = document.getElementById("productTableBody");
const productCount = document.getElementById("productCount");

const productSearch = document.getElementById("productSearch");
const productBrandFilter = document.getElementById("productBrandFilter");
const productSort = document.getElementById("productSort");

const addProductBtn = document.getElementById("addProductBtn");

const productModal = document.getElementById("productModal");
const deleteModal = document.getElementById("deleteModal");

const closeModalBtn = document.getElementById("closeModalBtn");
const cancelModalBtn = document.getElementById("cancelModalBtn");

const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");

const productForm = document.getElementById("productForm");
const productCategory = document.getElementById("productCategory");

const productBrand = document.getElementById("productBrand");


// ========================================
// DANH SÁCH THƯƠNG HIỆU GỢI Ý
// ========================================

const defaultBrands = [
    "Apple",
    "Samsung",
    "Xiaomi",
    "OPPO",
    "Vivo",
    "Realme",
    "Huawei",
    "Honor",
    "Google Pixel",
    "OnePlus",
    "ASUS",
    "Sony",
    "Nokia",
    "Motorola",
    "Nothing",
    "Tecno",
    "Infinix",
    "ZTE",
    "Lenovo"
];


// ========================================
// HIỂN THỊ GỢI Ý THƯƠNG HIỆU
// ========================================

function renderBrandSuggestions() {

    const datalist = document.getElementById("brandSuggestions");

    if (!datalist) return;

    const existingBrands = products
        .map(product => String(product.brand || "").trim())
        .filter(Boolean);

    const allBrands = [
        ...new Set([
            ...defaultBrands,
            ...existingBrands
        ])
    ].sort((a, b) => a.localeCompare(b, "vi"));

    datalist.innerHTML = "";

    allBrands.forEach(brand => {

        const option = document.createElement("option");

        option.value = brand;

        datalist.appendChild(option);

    });

}


// ========================================
// KIỂM TRA TÀI KHOẢN ADMIN
// ========================================

console.log("✅ admin/products.js đã chạy");

onAuthStateChanged(auth, async (user) => {

    currentUserIsAdmin = false;

    if (!user) {
        console.error("❌ Chưa đăng nhập Firebase");
        return;
    }

    console.log("===== KIỂM TRA ADMIN =====");
    console.log("Email:", user.email);
    console.log("UID:", user.uid);

    try {

        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            console.error("❌ Không tìm thấy tài khoản Admin trong Firestore");
            return;
        }

        const userData = userSnap.data();
        const role = userData.role;

        console.log("Role gốc:", JSON.stringify(role));

        currentUserIsAdmin =
            typeof role === "string" &&
            role.trim().toLowerCase() === "admin";

        console.log(
            currentUserIsAdmin
                ? "✅ Tài khoản có quyền Admin"
                : "❌ Tài khoản không có quyền Admin"
        );

    } catch (error) {

        console.error("❌ Lỗi kiểm tra Admin:", error);

    }

});


// ========================================
// KIỂM TRA QUYỀN ADMIN
// ========================================

function checkAdminPermission() {

    if (!auth.currentUser) {
        alert("Bạn chưa đăng nhập. Vui lòng đăng nhập lại.");
        return false;
    }

    if (!currentUserIsAdmin) {
        alert("Tài khoản không có quyền quản trị viên.");
        return false;
    }

    return true;

}


// ========================================
// FORMAT GIÁ
// ========================================

function formatPrice(price) {

    return Number(price || 0).toLocaleString("vi-VN") + " ₫";

}


// ========================================
// LOAD CATEGORIES
// ========================================

async function loadCategories() {

    if (!productCategory) return;

    try {

        const snapshot = await getDocs(
            collection(db, "categories")
        );

        categories = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        console.log(
            "✅ Đã tải",
            categories.length,
            "danh mục"
        );

        renderCategoryOptions();

    } catch (error) {

        console.error("❌ Lỗi tải danh mục:", error);

        productCategory.innerHTML = `
            <option value="">
                Không thể tải danh mục
            </option>
        `;

    }

}


// ========================================
// HIỂN THỊ DANH MỤC
// ========================================

function renderCategoryOptions(selectedCategory = "") {

    if (!productCategory) return;

    productCategory.innerHTML = `
        <option value="">
            Chọn danh mục
        </option>
    `;

    categories.forEach(category => {

        const name = category.name || "";

        const option = document.createElement("option");

        option.value = name;
        option.textContent = name;

        if (name === selectedCategory) {
            option.selected = true;
        }

        productCategory.appendChild(option);

    });

}


// ========================================
// HIỂN THỊ BỘ LỌC THƯƠNG HIỆU
// ========================================

function renderBrandFilterOptions() {

    if (!productBrandFilter) return;

    const selectedBrand = productBrandFilter.value;

    const brands = [
        ...new Set(
            products
                .map(product => String(product.brand || "").trim())
                .filter(Boolean)
        )
    ].sort((a, b) => a.localeCompare(b, "vi"));

    productBrandFilter.innerHTML = `
        <option value="">
            Tất cả thương hiệu
        </option>
    `;

    brands.forEach(brand => {

        const option = document.createElement("option");

        option.value = brand;
        option.textContent = brand;

        productBrandFilter.appendChild(option);

    });

    if (brands.includes(selectedBrand)) {
        productBrandFilter.value = selectedBrand;
    }

}


// ========================================
// LOAD PRODUCTS
// ========================================

async function loadProducts() {

    console.log("⏳ Đang tải products từ Firestore...");

    try {

        const snapshot = await getDocs(
            collection(db, "products")
        );

        products = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        console.log(
            "✅ Firestore trả về:",
            products.length,
            "sản phẩm"
        );

        // Cập nhật danh sách thương hiệu
        renderBrandFilterOptions();

        // Cập nhật gợi ý thương hiệu
        renderBrandSuggestions();

        // Hiển thị sản phẩm
        renderProducts();

    } catch (error) {

        console.error("❌ Lỗi tải sản phẩm:", error);

        if (productTableBody) {
            productTableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="admin-table-loading">
                        ❌ Không thể tải sản phẩm
                        <br><br>
                        ${error.message}
                    </td>
                </tr>
            `;
        }

    }

}


// ========================================
// RENDER PRODUCTS
// ========================================

function renderProducts() {

    if (!productTableBody) return;

    let result = [...products];

    // TÌM KIẾM

    const keyword = productSearch.value
        .trim()
        .toLowerCase();

    if (keyword) {

        result = result.filter(product => {

            const name = String(product.name || "").toLowerCase();
            const brand = String(product.brand || "").toLowerCase();

            return (
                name.includes(keyword) ||
                brand.includes(keyword)
            );

        });

    }

    // LỌC THƯƠNG HIỆU

    const brand = productBrandFilter.value.trim();

    if (brand) {

        result = result.filter(product =>
            String(product.brand || "").trim() === brand
        );

    }

    // SẮP XẾP

    if (productSort.value === "priceLow") {

        result.sort(
            (a, b) => Number(a.price || 0) - Number(b.price || 0)
        );

    } else if (productSort.value === "priceHigh") {

        result.sort(
            (a, b) => Number(b.price || 0) - Number(a.price || 0)
        );

    } else if (productSort.value === "nameAZ") {

        result.sort(
            (a, b) =>
                String(a.name || "").localeCompare(
                    String(b.name || ""),
                    "vi"
                )
        );

    }

    // SỐ LƯỢNG SẢN PHẨM

    if (productCount) {
        productCount.textContent = result.length;
    }

    // KHÔNG CÓ SẢN PHẨM

    if (result.length === 0) {

        productTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="admin-table-loading">
                    📦 Chưa có sản phẩm
                </td>
            </tr>
        `;

        return;

    }

    // HIỂN THỊ DANH SÁCH

    productTableBody.innerHTML = result.map(product => {

        const stock = Number(product.stock || 0);

        let stockText;
        let stockClass;

        if (stock <= 0) {

            stockText = "Hết hàng";
            stockClass = "out";

        } else if (stock <= 5) {

            stockText = "Sắp hết";
            stockClass = "low";

        } else {

            stockText = "Còn hàng";
            stockClass = "available";

        }

        return `
            <tr>

                <td>
                    <div class="admin-product-cell">

                        <img
                            src="${product.image || "https://placehold.co/80x80?text=Phone"}"
                            alt="${product.name || "Sản phẩm"}"
                            onerror="this.src='https://placehold.co/80x80?text=Phone'"
                        >

                        <div>
                            <strong>
                                ${product.name || "Chưa đặt tên"}
                            </strong>

                            <small>
                                ID: ${product.id}
                            </small>
                        </div>

                    </div>
                </td>

                <td>
                    ${product.brand || "-"}
                </td>

                <td>
                    <strong class="admin-product-price">
                        ${formatPrice(product.price)}
                    </strong>
                </td>

                <td>
                    ${stock}
                </td>

                <td>
                    <span class="admin-stock ${stockClass}">
                        ${stockText}
                    </span>
                </td>

                <td>
                    <div class="admin-action-buttons">

                        <button
                            type="button"
                            class="admin-edit-btn"
                            data-id="${product.id}"
                        >
                            ✏️
                        </button>

                        <button
                            type="button"
                            class="admin-delete-btn"
                            data-id="${product.id}"
                        >
                            🗑️
                        </button>

                    </div>
                </td>

            </tr>
        `;

    }).join("");


    // NÚT SỬA

    document.querySelectorAll(".admin-edit-btn")
        .forEach(button => {

            button.addEventListener("click", () => {

                editProduct(button.dataset.id);

            });

        });


    // NÚT XÓA

    document.querySelectorAll(".admin-delete-btn")
        .forEach(button => {

            button.addEventListener("click", () => {

                deleteProduct(button.dataset.id);

            });

        });

}


// ========================================
// MỞ FORM THÊM SẢN PHẨM
// ========================================

async function openAddModal() {

    if (!checkAdminPermission()) return;

    editingProductId = null;

    document.getElementById("modalTitle").textContent =
        "Thêm sản phẩm";

    productForm.reset();

    await loadCategories();

    renderCategoryOptions();

    renderBrandSuggestions();

    productModal.classList.add("show");

}


// ========================================
// ĐÓNG FORM
// ========================================

function closeProductModal() {

    productModal.classList.remove("show");

    productForm.reset();

    editingProductId = null;

}


// ========================================
// SỬA SẢN PHẨM
// ========================================

async function editProduct(id) {

    if (!checkAdminPermission()) return;

    const product = products.find(
        item => item.id === id
    );

    if (!product) {

        alert("Không tìm thấy sản phẩm.");

        return;

    }

    editingProductId = id;

    document.getElementById("modalTitle").textContent =
        "Chỉnh sửa sản phẩm";

    await loadCategories();

    renderCategoryOptions(product.category || "");

    renderBrandSuggestions();

    document.getElementById("productName").value =
        product.name || "";

    document.getElementById("productBrand").value =
        product.brand || "";

    document.getElementById("productPrice").value =
        product.price || "";

    document.getElementById("productStock").value =
        product.stock ?? "";

    document.getElementById("productImage").value =
        product.image || "";

    document.getElementById("productDescription").value =
        product.description || "";

    productModal.classList.add("show");

}


// ========================================
// LƯU SẢN PHẨM
// ========================================

async function saveProduct(event) {

    event.preventDefault();

    if (!checkAdminPermission()) return;

    // LẤY DỮ LIỆU FORM

    const name = document
        .getElementById("productName")
        .value.trim();

    const brand = document
        .getElementById("productBrand")
        .value.trim();

    const category = document
        .getElementById("productCategory")
        .value.trim();

    const price = Number(
        document.getElementById("productPrice").value
    );

    const stock = Number(
        document.getElementById("productStock").value
    );

    const image = document
        .getElementById("productImage")
        .value.trim();

    const description = document
        .getElementById("productDescription")
        .value.trim();


    // KIỂM TRA DỮ LIỆU

    if (!name) {
        alert("Vui lòng nhập tên sản phẩm.");
        return;
    }

    if (!brand) {
        alert("Vui lòng nhập thương hiệu.");
        return;
    }

    if (!category) {
        alert("Vui lòng chọn danh mục.");
        return;
    }

    if (!Number.isFinite(price) || price <= 0) {
        alert("Giá sản phẩm không hợp lệ.");
        return;
    }

    if (!Number.isInteger(stock) || stock < 0) {
        alert("Số lượng tồn kho không hợp lệ.");
        return;
    }


    // DỮ LIỆU LƯU FIRESTORE

    try {

        const data = {

            name,
            brand,
            category,
            price,
            stock,
            image,
            description,

            updatedAt: serverTimestamp()

        };


        // THÊM SẢN PHẨM

        if (editingProductId === null) {

            await addDoc(
                collection(db, "products"),
                {
                    ...data,
                    createdAt: serverTimestamp()
                }
            );

            alert("✅ Thêm sản phẩm thành công!");

        }

        // CẬP NHẬT SẢN PHẨM

        else {

            await updateDoc(
                doc(db, "products", editingProductId),
                data
            );

            alert("✅ Cập nhật sản phẩm thành công!");

        }


        closeProductModal();

        await loadProducts();

    } catch (error) {

        console.error("❌ Lỗi lưu sản phẩm:", error);

        alert(
            "❌ Lỗi khi lưu sản phẩm:\n" +
            error.message
        );

    }

}


// ========================================
// MỞ XÁC NHẬN XÓA
// ========================================

function deleteProduct(id) {

    if (!checkAdminPermission()) return;

    const product = products.find(
        item => item.id === id
    );

    if (!product) return;

    deletingProductId = id;

    document.getElementById("deleteMessage").textContent =
        `Bạn có chắc chắn muốn xóa "${product.name}"?`;

    deleteModal.classList.add("show");

}


// ========================================
// XÁC NHẬN XÓA SẢN PHẨM
// ========================================

async function confirmDelete() {

    if (!checkAdminPermission()) return;

    if (!deletingProductId) return;

    try {

        await deleteDoc(
            doc(db, "products", deletingProductId)
        );

        alert("✅ Đã xóa sản phẩm.");

        deleteModal.classList.remove("show");

        deletingProductId = null;

        await loadProducts();

    } catch (error) {

        console.error("❌ Lỗi xóa sản phẩm:", error);

        alert(
            "❌ Không thể xóa sản phẩm:\n" +
            error.message
        );

    }

}


// ========================================
// CÁC SỰ KIỆN
// ========================================

if (addProductBtn) {

    addProductBtn.addEventListener(
        "click",
        openAddModal
    );

}

if (closeModalBtn) {

    closeModalBtn.addEventListener(
        "click",
        closeProductModal
    );

}

if (cancelModalBtn) {

    cancelModalBtn.addEventListener(
        "click",
        closeProductModal
    );

}

if (productForm) {

    productForm.addEventListener(
        "submit",
        saveProduct
    );

}

if (cancelDeleteBtn) {

    cancelDeleteBtn.addEventListener("click", () => {

        deleteModal.classList.remove("show");

        deletingProductId = null;

    });

}

if (confirmDeleteBtn) {

    confirmDeleteBtn.addEventListener(
        "click",
        confirmDelete
    );

}

if (productSearch) {

    productSearch.addEventListener(
        "input",
        renderProducts
    );

}

if (productBrandFilter) {

    productBrandFilter.addEventListener(
        "change",
        renderProducts
    );

}

if (productSort) {

    productSort.addEventListener(
        "change",
        renderProducts
    );

}


// ========================================
// CLICK OVERLAY
// ========================================

const productOverlay = document.querySelector(
    "#productModal .admin-modal-overlay"
);

if (productOverlay) {

    productOverlay.addEventListener(
        "click",
        closeProductModal
    );

}

const deleteOverlay = document.querySelector(
    "#deleteModal .admin-modal-overlay"
);

if (deleteOverlay) {

    deleteOverlay.addEventListener("click", () => {

        deleteModal.classList.remove("show");

        deletingProductId = null;

    });

}


// ========================================
// KHỞI ĐỘNG
// ========================================

async function init() {

    console.log("🚀 Đang khởi động quản lý sản phẩm...");

    await loadCategories();

    await loadProducts();

    console.log("✅ Khởi động quản lý sản phẩm hoàn tất.");

}

init();
