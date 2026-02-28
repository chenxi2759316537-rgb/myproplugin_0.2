/*
    模块：智能对象工具 (2025 极简融合版 v14)
    
    【核心变更】
    已集成用户提供的“原位打散脚本 v2.0”核心逻辑。
    摒弃了复杂的“副本/内部编辑”方案，改用“打散后缩放校准”方案。
    此方案更稳定，直接对原图层操作，无需创建副本和切换文档，
    彻底解决了“命令不可用”和“图层遮挡”的问题。
*/

// =================================================================================
// 1. 栅格化所有智能对象
// =================================================================================
function Run_SO_RasterizeAll() {
    if (!app.documents.length) return;
    var originalMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;
    try {
        app.activeDocument.suspendHistory("栅格化所有智能对象", "processSORasterize()");
    } catch(e) {} finally {
        app.displayDialogs = originalMode;
    }
}

function processSORasterize() {
    recursiveSORasterize(app.activeDocument);
}

function recursiveSORasterize(parent) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        if (layer.typename == "LayerSet") {
            recursiveSORasterize(layer);
        } else if (layer.kind == LayerKind.SMARTOBJECT) {
            try {
                app.activeDocument.activeLayer = layer;
                layer.rasterize(RasterizeType.ENTIRELAYER);
            } catch(e){}
        }
    }
}

// =================================================================================
// 2. 原位打散 (v14 融合版)
// =================================================================================
function Run_SO_Unpack() {
    if (!app.documents.length) return;
    
    var originalMode = app.displayDialogs;
    
    // 日志系统保留，以防万一
    var debugLog = "=== 脚本运行日志 (v14 " + new Date().toTimeString() + ") ===\n";
    function log(msg) { debugLog += "-> " + msg + "\n"; }
    
    function writeLogToDesktop() {
        try {
            var f = new File(Folder.desktop + "/PS_SmartObject_Log.txt");
            f.encoding = "UTF-8";
            f.open("w");
            f.write(debugLog);
            f.close();
        } catch(e) {}
    }

    try {
        var doc = app.activeDocument;
        var layer = doc.activeLayer;
        
        if (layer.kind != LayerKind.SMARTOBJECT) {
            alert("请先选中一个智能对象图层。");
            return;
        }
        
        app.displayDialogs = DialogModes.ALL;
        var compress = confirm("【极简融合版 v14】\n是否将图片压缩？\n\n是 (Yes)：压缩 (使用新算法)\n否 (No)：原大释放");
        app.displayDialogs = DialogModes.NO; // 恢复静默
        
        log("用户选择压缩: " + compress);

        // 先解锁，防止图层被锁定导致无法打散
        forceUnlockSmartObject_Safe(layer);

        if (compress) {
            // 使用新逻辑
            unpackWithCompression_Direct(doc, layer, log);
        } else {
            // 原大释放
            unpackOriginal(doc);
        }
        
        log("流程结束。");
        writeLogToDesktop();
        
        // 成功提示
        // alert("✅ 打散完成"); // 如果觉得弹窗烦，可以注释掉这行

    } catch(e) {
        log("!!! 全局异常: " + e);
        writeLogToDesktop();
        
        app.displayDialogs = DialogModes.ALL;
        alert("❌ 脚本中断\n原因: " + e + "\n日志已保存至桌面。");
    } finally {
        app.displayDialogs = originalMode;
    }
}

// 方案 A: 压缩模式 (直接打散 + 缩放校准)
// 逻辑来源：用户提供的“新建 文本文档.jsx”
function unpackWithCompression_Direct(doc, layer, log) {
    var originalRuler = app.preferences.rulerUnits;
    app.preferences.rulerUnits = Units.PIXELS;
    
    try {
        log("[Step 1] 记录原始状态...");
        // 1. 获取原始边界信息
        var originalBounds = layer.bounds;
        
        // 使用 .as("px") 确保数值准确
        var x1 = originalBounds[0].as("px");
        var y1 = originalBounds[1].as("px");
        var x2 = originalBounds[2].as("px");
        var y2 = originalBounds[3].as("px");

        var originalWidth = x2 - x1;
        var originalHeight = y2 - y1;
        
        // 计算原始中心点
        var originalCenterX = x1 + originalWidth / 2;
        var originalCenterY = y1 + originalHeight / 2;
        
        log("原始尺寸: " + originalWidth + " x " + originalHeight);

        // 2. 执行打散
        log("[Step 2] 执行直接打散 (placedLayerConvertToLayers)...");
        try {
            var idplacedLayerConvertToLayers = stringIDToTypeID("placedLayerConvertToLayers");
            var desc = new ActionDescriptor();
            executeAction(idplacedLayerConvertToLayers, desc, DialogModes.NO);
        } catch(e) {
            throw "打散命令执行失败 (可能是PS版本不兼容或图层异常): " + e;
        }
        
        // 3. 尺寸与位置校准
        log("[Step 3] 尺寸与位置校准...");
        
        // 打散后，当前选中的图层就是打散后的结果（可能是组，也可能是图层）
        var newLayer = doc.activeLayer;
        
        // 获取新边界信息
        var newBounds = newLayer.bounds;
        var nx1 = newBounds[0].as("px");
        var ny1 = newBounds[1].as("px");
        var nx2 = newBounds[2].as("px");
        var ny2 = newBounds[3].as("px");
        
        var newWidth = nx2 - nx1;
        var newHeight = ny2 - ny1;
        
        log("新尺寸: " + newWidth + " x " + newHeight);
        
        if (newWidth > 0 && newHeight > 0) {
            // 计算尺寸差异比例
            var scaleX = (originalWidth / newWidth) * 100;
            var scaleY = (originalHeight / newHeight) * 100;

            // 如果比例偏差超过 0.5%，则执行缩放
            if (Math.abs(scaleX - 100) > 0.5 || Math.abs(scaleY - 100) > 0.5) {
                log("检测到尺寸变化，执行缩放: " + scaleX.toFixed(2) + "%");
                newLayer.resize(scaleX, scaleY, AnchorPosition.MIDDLECENTER);
                
                // 4. 位置校准 (缩放后再次检查位置)
                var finalBounds = newLayer.bounds;
                var fx1 = finalBounds[0].as("px");
                var fy1 = finalBounds[1].as("px");
                var fx2 = finalBounds[2].as("px");
                var fy2 = finalBounds[3].as("px");
                
                var currentCenterX = fx1 + (fx2 - fx1) / 2;
                var currentCenterY = fy1 + (fy2 - fy1) / 2;
                
                var deltaX = originalCenterX - currentCenterX;
                var deltaY = originalCenterY - currentCenterY;
                
                if (Math.abs(deltaX) > 0.1 || Math.abs(deltaY) > 0.1) {
                    log("执行位置偏移修正: X=" + deltaX + ", Y=" + deltaY);
                    newLayer.translate(deltaX, deltaY);
                }
            } else {
                log("尺寸基本一致，无需缩放。");
            }
        }
        
        log("压缩释放处理完成。");

    } catch(e) {
        throw e;
    } finally {
        app.preferences.rulerUnits = originalRuler;
    }
}

// 方案 B: 原大模式
function unpackOriginal(doc) {
    try {
        resetSmartObjectTransform();
        performUnpack();
    } catch(e) {
        alert("释放失败: " + e);
    }
}

function performUnpack() {
    try {
        var idplacedLayerConvertToLayers = stringIDToTypeID( "placedLayerConvertToLayers" );
        executeAction( idplacedLayerConvertToLayers, undefined, DialogModes.NO );
    } catch(e) {
        throw e;
    }
}

function resetSmartObjectTransform() {
    try {
        var idTrnf = charIDToTypeID( "Trnf" );
        var desc = new ActionDescriptor();
        var idnull = charIDToTypeID( "null" );
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( idnull, ref );
        var idT = charIDToTypeID( "T   " );
        var desc2 = new ActionDescriptor();
        desc2.putUnitDouble( charIDToTypeID( "Wdth" ), charIDToTypeID( "#Prc" ), 100.000000 );
        desc2.putUnitDouble( charIDToTypeID( "Hght" ), charIDToTypeID( "#Prc" ), 100.000000 );
        desc.putObject( idT, idTrnf, desc2 );
        executeAction( idTrnf, desc, DialogModes.NO );
    } catch(e) {
        throw e;
    }
}

function forceUnlockSmartObject_Safe(layer) {
    try {
        var parent = layer.parent;
        while (parent && parent.typename == "LayerSet") {
             try { if (parent.allLocked) parent.allLocked = false; } catch(e){}
             try { if (!parent.visible) parent.visible = true; } catch(e){}
             parent = parent.parent;
        }
    } catch(e) {}
    
    try { if (!layer.visible) layer.visible = true; } catch(e){}
    try { if (layer.allLocked) layer.allLocked = false; } catch(e){}
    
    try {
        var idsetd = charIDToTypeID( "setd" );
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( charIDToTypeID( "null" ), ref );
        var layerDesc = new ActionDescriptor();
        var idlayerLocking = stringIDToTypeID( "layerLocking" );
        var lockDesc = new ActionDescriptor();
        lockDesc.putBoolean( stringIDToTypeID( "protectPosition" ), false );
        lockDesc.putBoolean( stringIDToTypeID( "protectAll" ), false );
        layerDesc.putObject( idlayerLocking, idlayerLocking, lockDesc );
        desc.putObject( charIDToTypeID( "T   " ), charIDToTypeID( "Lyr " ), layerDesc );
        executeAction( idsetd, desc, DialogModes.NO );
    } catch(e) {}
}

function makeActiveLayerByID(id) {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putIdentifier(charIDToTypeID("Lyr "), id);
        desc.putReference(charIDToTypeID("null"), ref);
        executeAction(charIDToTypeID("slct"), desc, DialogModes.NO);
    } catch(e) {
        throw e;
    }
}

function WaitForRedraw() {
    try {
        var eventWait = charIDToTypeID("Wait");
        var desc = new ActionDescriptor();
        desc.putInteger(charIDToTypeID("Time"), 1); 
        executeAction(eventWait, desc, DialogModes.NO);
    } catch(e) {
        $.sleep(200);
    }
}

// =================================================================================
// 3. 链接对象转嵌入
// =================================================================================
function Run_SO_EmbedLinked() {
    if (!app.documents.length) return;
    var originalMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;
    try {
        app.activeDocument.suspendHistory("嵌入所有链接对象", "processEmbedLinked()");
    } catch(e) {} finally {
        app.displayDialogs = originalMode;
    }
}

function processEmbedLinked() {
    recursiveEmbed(app.activeDocument);
    try { app.refresh(); } catch(e){}
}

function recursiveEmbed(parent) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        if (layer.typename == "LayerSet") {
            recursiveEmbed(layer);
        } else if (layer.kind == LayerKind.SMARTOBJECT) {
            try {
                app.activeDocument.activeLayer = layer;
                var idplacedLayerEmbed = stringIDToTypeID( "placedLayerEmbed" );
                executeAction( idplacedLayerEmbed, undefined, DialogModes.NO );
            } catch(e) {}
        }
    }
}