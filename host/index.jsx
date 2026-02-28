/*
    主入口文件 index.jsx
    功能：环境初始化、全局变量定义、模块引入
*/

// =================================================================================
// 1. JSON Polyfill (必须最先加载，确保后续模块可用)
// =================================================================================
if (typeof JSON !== 'object') {
    JSON = {};
}
if (!JSON.parse) {
    JSON.parse = function (str) {
        try { return eval('(' + str + ')'); } catch (e) { return null; }
    };
}
if (!JSON.stringify) {
    JSON.stringify = function (obj) {
        var t = typeof (obj);
        if (t != "object" || obj === null) {
            if (t == "string") obj = '"' + obj.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
            return String(obj);
        } else {
            var n, v, json = [], arr = (obj && obj.constructor == Array);
            for (n in obj) {
                v = obj[n];
                t = typeof (v);
                if (t == "string") v = '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
                else if (t == "object" && v !== null) v = JSON.stringify(v);
                json.push((arr ? "" : '"' + n + '":') + String(v));
            }
            return (arr ? "[" : "{") + String(json) + (arr ? "]" : "}");
        }
    };
}

// =================================================================================
// 2. 全局变量初始化
// =================================================================================
if (typeof $.global.pluginCopiedStyle === "undefined") {
    $.global.pluginCopiedStyle = null;
}

// =================================================================================
// 3. 引入功能模块
// 注意：请确保 host 目录下有 modules 文件夹，且包含以下文件
// =================================================================================

// 引入图片处理模块 (裁剪、覆盖、换色、拼接、切片、压缩)
//@include "modules/image.jsx"

// 引入文字处理模块 (对齐、样式复制、中英互译)
//@include "modules/text.jsx"

// 引入参考线模块 (快速定位、网格)
//@include "modules/guide.jsx"

// 引入批量套版模块 (Excel/CSV 逻辑)
//@include "modules/batch.jsx"

// 引入图层管理模块 (重命名、清理、选择)
//@include "modules/layer.jsx"

// 🆕 引入智能对象模块 (栅格化、打散、链转嵌)
//@include "modules/smartObject.jsx"