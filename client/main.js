/* client/main.js (2025 智能参数兼容版) */

// =========================================================
// 0. 浏览器兼容模式 (防止在非PS环境下报错)
// =========================================================
if (typeof CSInterface === 'undefined') {
    console.warn("⚠️ 未检测到 CSInterface，已启用浏览器模拟模式。");
    
    // 模拟 CSInterface 类
    window.CSInterface = function() {
        this.evalScript = function(script, callback) {
            console.log("[Mock PS指令]: " + script);
            // 模拟常用返回值
            if (script === "Get_Selected_Layer_Info()") {
                if (callback) callback(JSON.stringify({name: "模拟图层", kind: "LayerKind.TEXT"}));
            } else if (script === "Get_Doc_Path()") {
                if (callback) callback(JSON.stringify({path: "C:/MockPath", name: "Template.psd"}));
            } else if (script.indexOf("Read_CSV_Content") > -1) {
                 if (callback) callback(JSON.stringify({status: "success", data: "变量1,变量2\nTest,Img.jpg"}));
            } else {
                if (callback) callback("done");
            }
        };
        this.getSystemPath = function() { return "MockExtensionPath"; };
        this.openURLInDefaultBrowser = function(url) { console.log("打开浏览器: " + url); };
        this.addEventListener = function() {};
        this.removeEventListener = function() {};
    };

    window.SystemPath = { EXTENSION: "extension" };
    
    // 模拟文件系统
    window.cep = {
        fs: {
            showOpenDialog: function() { return {data: ["C:/Mock/Template.csv"]}; },
            readFile: function() { return {err: 0, data: "变量1,变量2\nTest,Img.jpg"}; },
            writeFile: function() { return {err: 0}; }
        }
    };
}

// =========================================================
// 1. 初始化通信库
// =========================================================
var csInterface = new CSInterface();

// 2. 加载后端 JSX 脚本
// 这一步非常关键！它把 host/index.jsx 加载到 Photoshop 内存中
var extensionRoot = csInterface.getSystemPath(SystemPath.EXTENSION);
var jsxPath = extensionRoot + "/host/index.jsx";
csInterface.evalScript('$.evalFile("' + jsxPath + '")');

/**
 * 按钮点击触发函数 (智能版)
 * @param {string} command - JSX 函数名 或 带参数的函数调用字符串
 */
function runScript(command) {
    if (!csInterface) return;

    // 🔴 关键修复：智能判断是否需要加括号
    var finalCommand = command;
    // 如果命令里没有左括号 ( 说明是纯函数名，需要补全 ()
    if (command.indexOf("(") === -1) {
        finalCommand += "()";
    }
    // 如果已经有括号了（例如 Run_Guide('10,10')），就不再加了

    // 发送命令给 PS
    csInterface.evalScript(finalCommand);
}