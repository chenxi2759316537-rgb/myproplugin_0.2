// --- Tab 切换逻辑 ---
function switchTab(element, tabId) {
    var navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(function(item) { item.classList.remove('active'); });
    element.classList.add('active');
    var panels = document.querySelectorAll('.tab-panel');
    panels.forEach(function(panel) { panel.classList.remove('active'); });
    document.getElementById(tabId).classList.add('active');
}

// --- 回车键触发 ---
function checkEnter(e, funcName) {
    if (e.keyCode === 13 || e.key === "Enter") {
        e.preventDefault(); e.target.blur(); 
        // 检查全局函数是否存在并调用
        if (typeof window[funcName] === 'function') {
            window[funcName]();
        }
    }
}

// --- 通用格式化日期 ---
function formatDate() {
    var d = new Date();
    return d.getHours() + "" + d.getMinutes() + "" + d.getSeconds();
}