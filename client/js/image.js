// --- 图片批量处理模块逻辑 ---

// 批量裁剪
function runImageBatchCrop() {
    runScript('Run_BatchCrop');
}

// 批量覆盖 (水印)
function runImageBatchOverlay() {
    runScript('Run_BatchOverlay');
}

// 批量换色
function runImageColorReplace() {
    runScript('Run_ColorReplace');
}

// 长图拼接
function runImageStack() {
    runScript('Run_LayerStack');
}

// 长图切片
function runImageSlice() {
    runScript('Run_Slice');
}

// 批量压缩
function runImageCompress() {
    runScript('Run_Compress');
}