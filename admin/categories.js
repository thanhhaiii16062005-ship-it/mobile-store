
import { db } from "../js/firebase.js";

import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

let categories = [];

const categoryCollection = collection(db, "categories");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// TẢI DANH MỤC
async function loadCategories() {
    const list = document.getElementById("categoryList");

    if (!list) return;

    list.innerHTML = `
        <div class="category-empty">Đang tải danh mục...</div>
    `;

    try {
        const snapshot = await getDocs(categoryCollection);

        categories = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        renderCategories();

    } catch (error) {
        console.error("Lỗi tải danh mục:", error);

        list.innerHTML = `
            <div class="category-empty">
                <div class="empty-icon">⚠️</div>
                <h3>Không thể tải danh mục</h3>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

// CẬP NHẬT SỐ LƯỢNG
function updateCategoryCount() {
    const count = document.getElementById("categoryCount");
    const badge = document.getElementById("categoryBadge");

    if (count) count.textContent = categories.length;

    if (badge) {
        badge.textContent = `${categories.length} danh mục`;
    }
}

// HIỂN THỊ DANH MỤC
function renderCategories() {
    const list = document.getElementById("categoryList");

    if (!list) return;

    updateCategoryCount();

    const search = (
        document.getElementById("categorySearch")?.value || ""
    ).trim().toLowerCase();

    const filtered = categories.filter(category =>
        (category.name || "").toLowerCase().includes(search)
    );

    if (filtered.length === 0) {
        list.innerHTML = `
            <div class="category-empty">
                <div class="empty-icon">📂</div>
                <h3>${search ? "Không tìm thấy danh mục" : "Chưa có danh mục"}</h3>
                <p>
                    ${search
                        ? "Thử tìm kiếm bằng tên khác."
                        : "Hãy thêm danh mục đầu tiên của bạn."}
                </p>
            </div>
        `;
        return;
    }

    list.innerHTML = `
        <div class="category-table-wrap">
            <table class="category-table">
                <thead>
                    <tr>
                        <th>STT</th>
                        <th>Tên danh mục</th>
                        <th>Mã danh mục</th>
                        <th>Thao tác</th>
                    </tr>
                </thead>

                <tbody>
                    ${filtered.map((category, index) => `
                        <tr>
                            <td>${index + 1}</td>

                            <td>
                                <div class="category-name">
                                    <span class="category-symbol">📱</span>
                                    <span>${escapeHTML(category.name || "Chưa đặt tên")}</span>
                                </div>
                            </td>

                            <td>
                                <span class="category-id">
                                    ${escapeHTML(category.id)}
                                </span>
                            </td>

                            <td>
                                <div class="category-actions">
                                    <button
                                        type="button"
                                        class="btn-edit"
                                        data-action="edit"
                                        data-id="${escapeHTML(category.id)}"
                                    >✏️ Sửa</button>

                                    <button
                                        type="button"
                                        class="btn-delete"
                                        data-action="delete"
                                        data-id="${escapeHTML(category.id)}"
                                    >🗑 Xóa</button>
                                </div>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

// THÊM DANH MỤC
async function addCategory(event) {
    event.preventDefault();

    const input = document.getElementById("categoryName");
    const name = input.value.trim();

    if (!name) {
        alert("Vui lòng nhập tên danh mục!");
        return;
    }

    const exists = categories.some(category =>
        (category.name || "").toLowerCase() === name.toLowerCase()
    );

    if (exists) {
        alert("Danh mục này đã tồn tại!");
        return;
    }

    const button = event.submitter;
    if (button) button.disabled = true;

    try {
        await addDoc(categoryCollection, {
            name,
            createdAt: serverTimestamp()
        });

        alert("Thêm danh mục thành công!");

        input.value = "";

        await loadCategories();

    } catch (error) {
        console.error("Lỗi thêm danh mục:", error);
        alert("Không thể thêm danh mục: " + error.message);

    } finally {
        if (button) button.disabled = false;
    }
}

// SỬA DANH MỤC
async function editCategory(categoryId) {
    const category = categories.find(item => item.id === categoryId);

    if (!category) return;

    const newName = prompt(
        "Nhập tên danh mục mới:",
        category.name || ""
    );

    if (newName === null) return;

    const name = newName.trim();

    if (!name) {
        alert("Tên danh mục không được để trống!");
        return;
    }

    const exists = categories.some(item =>
        item.id !== categoryId &&
        (item.name || "").toLowerCase() === name.toLowerCase()
    );

    if (exists) {
        alert("Tên danh mục này đã tồn tại!");
        return;
    }

    try {
        await updateDoc(doc(db, "categories", categoryId), {
            name,
            updatedAt: serverTimestamp()
        });

        alert("Cập nhật danh mục thành công!");

        await loadCategories();

    } catch (error) {
        console.error("Lỗi sửa danh mục:", error);
        alert("Không thể sửa danh mục: " + error.message);
    }
}

// XÓA DANH MỤC
async function deleteCategory(categoryId) {
    const category = categories.find(item => item.id === categoryId);

    if (!category) return;

    const confirmed = confirm(
        `Bạn có chắc muốn xóa danh mục "${category.name}" không?`
    );

    if (!confirmed) return;

    try {
        await deleteDoc(doc(db, "categories", categoryId));

        alert("Đã xóa danh mục thành công!");

        await loadCategories();

    } catch (error) {
        console.error("Lỗi xóa danh mục:", error);
        alert("Không thể xóa danh mục: " + error.message);
    }
}

// SỰ KIỆN
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("categoryForm");
    const search = document.getElementById("categorySearch");
    const list = document.getElementById("categoryList");

    form?.addEventListener("submit", addCategory);

    search?.addEventListener("input", renderCategories);

    list?.addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") editCategory(id);
        if (action === "delete") deleteCategory(id);
    });

    loadCategories();
});
