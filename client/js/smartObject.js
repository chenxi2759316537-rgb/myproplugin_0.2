// --- 智能对象模块逻辑 ---

// 栅格化所有智能对象
function runSmartRasterize() {
    runScript('Run_SO_RasterizeAll');
}

// 原位打散
function runSmartUnpack() {
    runScript('Run_SO_Unpack');
}

// 链接对象转嵌入
function runSmartEmbed() {
    runScript('Run_SO_EmbedLinked');
}