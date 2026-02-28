/*
    模块：图片批量处理
    包含：批量裁剪、覆盖、换色、长图拼接、切片、压缩
*/

// --- 1. 批量裁剪 ---
function Run_BatchCrop() {
    var cutRanges = [];
    var processedCount = 0;
    var rootOutputFolder = null;
    var shouldRun = false;
    var cropMode = "Y"; 
    var win = new Window("dialog", "批量裁剪配置");
    win.orientation = "column"; win.alignChildren = "fill";
    var pnlMode = win.add("panel", undefined, "1. 裁剪模式");
    pnlMode.orientation = "row";
    var rbY = pnlMode.add("radiobutton", undefined, "纵向 (裁高度)");
    var rbX = pnlMode.add("radiobutton", undefined, "横向 (裁宽度)");
    rbY.value = true;
    var pnlInfo = win.add("panel", undefined, "2. 像素区间 (Start-End)");
    pnlInfo.alignChildren = "left";
    var lblTip = pnlInfo.add("statictext", undefined, "请输入Y轴区间:");
    var inputEt = win.add("edittext", [0, 0, 300, 100], "610-670\n780-878", {multiline: true});
    rbY.onClick = function() { lblTip.text = "请输入Y轴(高度)区间:"; };
    rbX.onClick = function() { lblTip.text = "请输入X轴(宽度)区间:"; };
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "开始");
    btnRun.onClick = function() {
        cropMode = rbX.value ? "X" : "Y";
        var lines = inputEt.text.split("\n");
        cutRanges = [];
        for (var i = 0; i < lines.length; i++) {
            var parts = lines[i].replace(/\s/g, "").split("-");
            if (parts.length === 2) {
                var s = parseInt(parts[0], 10); var e = parseInt(parts[1], 10);
                if (!isNaN(s) && !isNaN(e)) cutRanges.push({ start: s, end: e });
            }
        }
        if (cutRanges.length === 0) { alert("请输入有效的区间"); return; }
        shouldRun = true; win.close();
    };
    btnCancel.onClick = function() { win.close(); };
    win.center(); win.show();
    if (shouldRun) cropMain();
    function cropMain() {
        cutRanges.sort(function(a, b) { return b.start - a.start; });
        var rootFolder = Folder.selectDialog("请选择要裁剪的根文件夹");
        if (!rootFolder) return;
        rootOutputFolder = new Folder(rootFolder + "/image");
        if (!rootOutputFolder.exists) rootOutputFolder.create();
        var originalRuler = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        try {
            processFolder(rootFolder, rootOutputFolder);
            alert("裁剪完成! 共处理: " + processedCount);
            rootOutputFolder.execute();
        } catch(e) { alert(e); } 
        finally { app.preferences.rulerUnits = originalRuler; app.displayDialogs = DialogModes.ALL; }
    }
    function processFolder(currentInput, currentOutput) {
        var list = currentInput.getFiles();
        for (var i = 0; i < list.length; i++) {
            var item = list[i];
            if (item instanceof Folder) {
                if (decodeURI(item.absoluteURI) === decodeURI(rootOutputFolder.absoluteURI)) continue;
                var nextOut = new Folder(currentOutput + "/" + item.name);
                if (!nextOut.exists) nextOut.create();
                processFolder(item, nextOut);
            } else if (item.name.match(/\.(jpg|jpeg|png|tif|psd)$/i)) {
                processSingle(item, currentOutput);
            }
        }
    }
    function processSingle(fileObj, targetFolder) {
        try {
            var doc = open(fileObj);
            doc.flatten();
            for (var k = 0; k < cutRanges.length; k++) {
                var range = cutRanges[k];
                var cutSize = range.end - range.start;
                var w = doc.width.value; var h = doc.height.value;
                if (cropMode === "Y" && h >= range.end) {
                    if (range.end >= h) doc.resizeCanvas(w, h - cutSize, AnchorPosition.TOPCENTER);
                    else if (range.start <= 0) doc.resizeCanvas(w, h - cutSize, AnchorPosition.BOTTOMCENTER);
                    else {
                        doc.selection.select([[0, range.end], [w, range.end], [w, h], [0, h]]);
                        doc.selection.translate(0, -cutSize);
                        doc.selection.deselect();
                        doc.resizeCanvas(w, h - cutSize, AnchorPosition.TOPCENTER);
                    }
                } else if (cropMode === "X" && w >= range.end) {
                    if (range.end >= w) doc.resizeCanvas(w - cutSize, h, AnchorPosition.MIDDLELEFT);
                    else if (range.start <= 0) doc.resizeCanvas(w - cutSize, h, AnchorPosition.MIDDLERIGHT);
                    else {
                        doc.selection.select([[range.end, 0], [w, 0], [w, h], [range.end, h]]);
                        doc.selection.translate(-cutSize, 0);
                        doc.selection.deselect();
                        doc.resizeCanvas(w - cutSize, h, AnchorPosition.MIDDLELEFT);
                    }
                }
            }
            var saveFile = new File(targetFolder + "/" + fileObj.name.replace(/\.[^\.]+$/, '') + ".jpg");
            var opts = new JPEGSaveOptions(); opts.quality = 10;
            doc.saveAs(saveFile, opts, true, Extension.LOWERCASE);
            doc.close(SaveOptions.DONOTSAVECHANGES);
            processedCount++;
        } catch (e) { try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ex){} }
    }
}

// --- 2. 批量覆盖 ---
function Run_BatchOverlay() {
    var config = { mode: "IMAGE", overlayFile: null, hexColor: "000000", opacity: 50, jpegQuality: 10 };
    var shouldRun = false;
    var win = new Window("dialog", "批量覆盖配置");
    win.orientation = "column"; win.alignChildren = "fill";
    var pnlType = win.add("panel", undefined, "覆盖类型");
    pnlType.alignChildren = "left";
    var rbImg = pnlType.add("radiobutton", undefined, "覆盖图片 (水印)");
    var rbColor = pnlType.add("radiobutton", undefined, "覆盖指定颜色 (纯色层)");
    rbImg.value = true;
    var grpImg = win.add("group"); grpImg.alignChildren = "left";
    var btnFile = grpImg.add("button", undefined, "选择图片...");
    var lblFile = grpImg.add("statictext", undefined, "未选择", {truncate:"middle"}); lblFile.preferredSize.width = 150;
    var grpColor = win.add("group"); grpColor.alignChildren = "left";
    grpColor.add("statictext", undefined, "HEX颜色(#):");
    var etHex = grpColor.add("edittext", undefined, "000000"); etHex.preferredSize.width = 60;
    grpColor.add("statictext", undefined, "透明度(%):");
    var etOp = grpColor.add("edittext", undefined, "50"); etOp.preferredSize.width = 40;
    grpColor.enabled = false;
    rbImg.onClick = function() { config.mode = "IMAGE"; grpImg.enabled = true; grpColor.enabled = false; };
    rbColor.onClick = function() { config.mode = "COLOR"; grpImg.enabled = false; grpColor.enabled = true; };
    btnFile.onClick = function() {
        var f = File.openDialog("选择水印图片", "*.png;*.psd;*.jpg", false);
        if (f) { config.overlayFile = f; lblFile.text = f.name; }
    };
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "开始处理");
    btnRun.onClick = function() {
        if (config.mode === "IMAGE" && !config.overlayFile) { alert("请先选择图片！"); return; }
        config.hexColor = etHex.text;
        config.opacity = parseFloat(etOp.text);
        shouldRun = true; win.close();
    };
    btnCancel.onClick = function() { win.close(); };
    win.center(); win.show();
    if (shouldRun) startOverlay();
    function startOverlay() {
        var sourceFolder = Folder.selectDialog("请选择源图片文件夹");
        if (!sourceFolder) return;
        var outputRoot = new Folder(sourceFolder.fsName + "/image");
        if (!outputRoot.exists) outputRoot.create();
        var overlayDoc = null;
        if (config.mode === "IMAGE") overlayDoc = app.open(config.overlayFile);
        app.displayDialogs = DialogModes.NO;
        var count = 0;
        try {
            processRecursive(sourceFolder);
            alert("完成！处理数量: " + count);
            outputRoot.execute();
        } catch(e) { alert(e); }
        finally {
            if (overlayDoc) overlayDoc.close(SaveOptions.DONOTSAVECHANGES);
            app.displayDialogs = DialogModes.ALL;
        }
        function processRecursive(folder) {
            var files = folder.getFiles();
            for (var i=0; i<files.length; i++) {
                var f = files[i];
                if (f instanceof Folder) {
                    if (f.name !== "image") processRecursive(f);
                } else if (/\.(jpg|png|psd|tif)$/i.test(f.name)) {
                    processFile(f);
                    count++;
                }
            }
        }
        function processFile(file) {
            try {
                var doc = app.open(file);
                if (config.mode === "IMAGE") {
                    app.activeDocument = overlayDoc;
                    overlayDoc.activeLayer.duplicate(doc, ElementPlacement.PLACEATBEGINNING);
                    app.activeDocument = doc;
                } else {
                    var colorLayer = doc.artLayers.add();
                    colorLayer.name = "ColorOverlay";
                    var c = new SolidColor(); 
                    c.rgb.hexValue = config.hexColor.replace("#","");
                    doc.selection.selectAll();
                    doc.selection.fill(c);
                    doc.selection.deselect();
                    colorLayer.opacity = config.opacity;
                }
                var relPath = file.parent.fsName.substring(sourceFolder.fsName.length);
                var targetDir = new Folder(outputRoot.fsName + relPath);
                if (!targetDir.exists) targetDir.create();
                var jpgOpts = new JPEGSaveOptions(); jpgOpts.quality = config.jpegQuality;
                var saveFile = new File(targetDir + "/" + file.name.replace(/\.[^\.]+$/, '') + ".jpg");
                doc.saveAs(saveFile, jpgOpts, true, Extension.LOWERCASE);
                doc.close(SaveOptions.DONOTSAVECHANGES);
            } catch(e) {}
        }
    }
}

// --- 3. 批量换色 ---
function Run_ColorReplace() {
    var config = { srcHex: "3273c7", destHex: "193b69", fuzz: 100 };
    var shouldRun = false;
    var win = new Window("dialog", "批量换色配置");
    win.alignChildren = "fill";
    var grp1 = win.add("group");
    grp1.add("statictext", undefined, "原颜色HEX (#):");
    var etSrc = grp1.add("edittext", undefined, config.srcHex); etSrc.characters = 10;
    var grp2 = win.add("group");
    grp2.add("statictext", undefined, "新颜色HEX (#):");
    var etDest = grp2.add("edittext", undefined, config.destHex); etDest.characters = 10;
    var grp3 = win.add("group");
    grp3.add("statictext", undefined, "容差 (0-200):");
    var etFuzz = grp3.add("edittext", undefined, config.fuzz); etFuzz.characters = 5;
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "开始处理");
    btnRun.onClick = function() {
        config.srcHex = etSrc.text;
        config.destHex = etDest.text;
        config.fuzz = parseInt(etFuzz.text);
        shouldRun = true; win.close();
    };
    btnCancel.onClick = function() { win.close(); };
    win.center(); win.show();
    if (shouldRun) {
        var srcRGB = new SolidColor(); srcRGB.rgb.hexValue = config.srcHex.replace("#","");
        var destRGB = new SolidColor(); destRGB.rgb.hexValue = config.destHex.replace("#","");
        var sourceFolder = Folder.selectDialog("请选择源文件夹");
        if (!sourceFolder) return;
        var outputRoot = new Folder(sourceFolder + "/image");
        if (!outputRoot.exists) outputRoot.create();
        app.displayDialogs = DialogModes.NO;
        var count = 0;
        processRecursiveColor(sourceFolder);
        alert("换色完成: " + count);
        app.displayDialogs = DialogModes.ALL;
        outputRoot.execute();
        function processRecursiveColor(folder) {
            var files = folder.getFiles();
            for (var i=0; i<files.length; i++) {
                var f = files[i];
                if (f instanceof Folder) {
                    if (f.name !== "image") processRecursiveColor(f);
                } else if (/\.(jpg|png|psd|tif)$/i.test(f.name)) {
                    doReplace(f);
                    count++;
                }
            }
        }
        function doReplace(file) {
            try {
                var doc = app.open(file);
                if (doc.mode != DocumentMode.RGB) doc.changeMode(ChangeMode.RGB);
                var desc = new ActionDescriptor();
                desc.putInteger(charIDToTypeID("Fzns"), config.fuzz);
                var cDesc = new ActionDescriptor();
                cDesc.putDouble(charIDToTypeID("Rd  "), srcRGB.rgb.red);
                cDesc.putDouble(charIDToTypeID("Grn "), srcRGB.rgb.green);
                cDesc.putDouble(charIDToTypeID("Bl  "), srcRGB.rgb.blue);
                desc.putObject(charIDToTypeID("Mnm "), charIDToTypeID("RGBC"), cDesc);
                desc.putObject(charIDToTypeID("Mxm "), charIDToTypeID("RGBC"), cDesc);
                executeAction(charIDToTypeID("ClrR"), desc, DialogModes.NO);
                try {
                    doc.selection.fill(destRGB, ColorBlendMode.NORMAL, 100, false);
                    doc.selection.deselect();
                } catch(e) { doc.selection.deselect(); }
                var relPath = file.parent.fsName.substring(sourceFolder.fsName.length);
                var targetDir = new Folder(outputRoot.fsName + relPath);
                if (!targetDir.exists) targetDir.create();
                var jpgOpts = new JPEGSaveOptions(); jpgOpts.quality = 10;
                doc.saveAs(new File(targetDir + "/" + file.name), jpgOpts, true, Extension.LOWERCASE);
                doc.close(SaveOptions.DONOTSAVECHANGES);
            } catch(e) { try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ex){} }
        }
    }
}

// --- 4. 长图拼接 ---
function Run_LayerStack() {
    var targetWidth = 1000;
    var shouldRun = false;
    var win = new Window("dialog", "图片拼接长图");
    win.alignChildren = "fill";
    var grp1 = win.add("group");
    grp1.add("statictext", undefined, "目标宽度 (px):");
    var etWidth = grp1.add("edittext", undefined, "1000"); etWidth.characters = 6;
    grp1.add("statictext", undefined, "注意: 所有图片将缩放至此宽度后拼接");
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "选择文件夹并开始");
    btnRun.onClick = function() {
        var val = parseInt(etWidth.text);
        if (isNaN(val) || val < 10) { alert("请输入有效的宽度数值"); return; }
        targetWidth = val;
        shouldRun = true;
        win.close();
    }
    btnCancel.onClick = function() { win.close(); };
    win.center(); win.show();
    if (shouldRun) processStacking();
    function processStacking() {
        var folder = Folder.selectDialog("选择包含需要拼接图片的文件夹");
        if (!folder) return;
        var files = folder.getFiles();
        var imgFiles = [];
        for (var i=0; i<files.length; i++) {
             if (/\.(jpg|jpeg|png|tif|psd)$/i.test(files[i].name)) imgFiles.push(files[i]);
        }
        if (imgFiles.length === 0) { alert("文件夹内没有找到图片"); return; }
        imgFiles.sort(function(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
        var originalRuler = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        try {
            var baseDoc = app.open(imgFiles[0]);
            resizeToWidth(baseDoc, targetWidth);
            if (baseDoc.layers.length > 0) {
                 if (baseDoc.activeLayer.isBackgroundLayer) baseDoc.activeLayer.isBackgroundLayer = false;
            }
            var currentY = baseDoc.height.value;
            for (var i = 1; i < imgFiles.length; i++) {
                var f = imgFiles[i];
                var tempDoc = app.open(f);
                resizeToWidth(tempDoc, targetWidth);
                tempDoc.selection.selectAll();
                tempDoc.selection.copy();
                var h = tempDoc.height.value;
                tempDoc.close(SaveOptions.DONOTSAVECHANGES);
                app.activeDocument = baseDoc;
                baseDoc.resizeCanvas(targetWidth, currentY + h, AnchorPosition.TOPCENTER);
                baseDoc.paste();
                var layer = baseDoc.activeLayer;
                var bounds = layer.bounds; 
                var dx = 0 - bounds[0].value; 
                var dy = currentY - bounds[1].value;
                layer.translate(dx, dy);
                currentY += h;
            }
            alert("拼接完成！共拼接 " + imgFiles.length + " 张图片。");
        } catch(e) { alert("拼接出错: " + e); } 
        finally { app.preferences.rulerUnits = originalRuler; app.displayDialogs = DialogModes.ALL; }
    }
    function resizeToWidth(doc, w) {
        if (Math.abs(doc.width.value - w) > 1) {
            var h = (w / doc.width.value) * doc.height.value;
            doc.resizeImage(UnitValue(w, "px"), UnitValue(h, "px"), null, ResampleMethod.BICUBIC);
        }
    }
}

// --- 5. 长图切片 ---
function Run_Slice() {
    if (app.documents.length === 0) { alert("请先打开一张图"); return; }
    var sliceH = 1000;
    var jpgQ = 10;
    var shouldRun = false;
    var win = new Window("dialog", "切片配置");
    win.alignChildren = "fill";
    var grp1 = win.add("group");
    grp1.add("statictext", undefined, "切片高度 (px):");
    var etH = grp1.add("edittext", undefined, "1000"); etH.characters = 6;
    var grp2 = win.add("group");
    grp2.add("statictext", undefined, "JPG质量 (0-12):");
    var etQ = grp2.add("edittext", undefined, "10"); etQ.characters = 4;
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "选择文件夹并开始");
    btnRun.onClick = function() {
        sliceH = parseInt(etH.text);
        jpgQ = parseInt(etQ.text);
        shouldRun = true; win.close();
    };
    btnCancel.onClick = function() { win.close(); };
    win.center(); win.show();
    if (shouldRun) {
        var doc = app.activeDocument;
        var originalRuler = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        var outputFolder = Folder.selectDialog("保存位置");
        if (outputFolder) {
            try {
                var docW = doc.width;
                var docH = doc.height;
                var curTop = 0;
                var idx = 1;
                var baseName = doc.name.replace(/\.[^\.]+$/, "");
                while (curTop < docH) {
                    var actH = (curTop + sliceH > docH) ? docH - curTop : sliceH;
                    doc.selection.select([[0, curTop], [docW, curTop], [docW, curTop+actH], [0, curTop+actH]]);
                    try{ doc.selection.copy(true); } catch(e){ doc.selection.copy(); }
                    var newDoc = app.documents.add(docW, actH, doc.resolution, baseName+"_"+idx, NewDocumentMode.RGB, DocumentFill.TRANSPARENT);
                    newDoc.paste(); newDoc.flatten();
                    var opts = new JPEGSaveOptions();
                    opts.quality = jpgQ;
                    newDoc.saveAs(new File(outputFolder+"/"+baseName+"_"+pad(idx)+".jpg"), opts, true);
                    newDoc.close(SaveOptions.DONOTSAVECHANGES);
                    app.activeDocument = doc;
                    doc.selection.deselect();
                    curTop += sliceH;
                    idx++;
                }
                alert("切片完成！");
                outputFolder.execute();
            } catch(e) { alert(e); }
        }
        app.preferences.rulerUnits = originalRuler;
    }
    function pad(n, width) { return (n<10) ? "0"+n : n; }
}

// --- 6. 批量压缩 (优化：增加宽/高/长边混合控制) ---
function Run_Compress() {
    // 增加宽高配置
    var config = { resizeMode: false, wVal: 0, hVal: 0, lVal: 0, limitMode: false, maxMB: 2 };
    var shouldRun = false;
    var sourceFolder = null;
    var win = new Window("dialog", "批量压缩工具");
    win.alignChildren = "fill";
    
    // --- 源文件区域 ---
    var pnlSrc = win.add("panel", undefined, "1. 源文件");
    var grpSrc = pnlSrc.add("group");
    var btnFolder = grpSrc.add("button", undefined, "选择文件夹...");
    var lblFolder = grpSrc.add("statictext", undefined, "未选择", {truncate: "middle"}); 
    lblFolder.preferredSize.width = 200;
    
    // --- 尺寸设置区域 ---
    var pnlSize = win.add("panel", undefined, "2. 尺寸调整 (可选)");
    pnlSize.alignChildren = "left";
    var chkResize = pnlSize.add("checkbox", undefined, "启用尺寸调整");
    
    // 宽/高/长边输入组
    var grpResize = pnlSize.add("group");
    grpResize.orientation = "column"; 
    grpResize.alignChildren = "left";
    
    var row1 = grpResize.add("group");
    row1.add("statictext", undefined, "宽 (W):");
    var etW = row1.add("edittext", undefined, ""); etW.characters = 5;
    row1.add("statictext", undefined, "px   ");
    
    row1.add("statictext", undefined, "高 (H):");
    var etH = row1.add("edittext", undefined, ""); etH.characters = 5;
    row1.add("statictext", undefined, "px");

    var row2 = grpResize.add("group");
    row2.add("statictext", undefined, "长边限制:");
    var etL = row2.add("edittext", undefined, ""); etL.characters = 5;
    row2.add("statictext", undefined, "px (等比缩放最长边)");

    var lblHint = grpResize.add("statictext", undefined, "提示: 同时填宽高则强制拉伸; 仅填一项则等比缩放。");
    lblHint.graphics.foregroundColor = lblHint.graphics.newPen(lblHint.graphics.PenType.SOLID_COLOR, [0.5, 0.5, 0.5], 1);

    grpResize.enabled = false;
    chkResize.onClick = function() { grpResize.enabled = chkResize.value; };
    
    // --- 文件大小限制区域 ---
    var pnlLimit = win.add("panel", undefined, "3. 文件体积限制 (可选)");
    pnlLimit.alignChildren = "left";
    var chkLimit = pnlLimit.add("checkbox", undefined, "限制文件大小 (MB)");
    var grpLimit = pnlLimit.add("group");
    grpLimit.add("statictext", undefined, "目标:");
    var etMB = grpLimit.add("edittext", undefined, "2"); etMB.characters = 5;
    grpLimit.add("statictext", undefined, "MB (自动降低质量)");
    grpLimit.enabled = false;
    chkLimit.onClick = function() { grpLimit.enabled = chkLimit.value; };
    
    // --- 底部按钮 ---
    var grpBtns = win.add("group"); grpBtns.alignment = "right";
    var btnCancel = grpBtns.add("button", undefined, "取消");
    var btnRun = grpBtns.add("button", undefined, "开始处理");
    
    btnFolder.onClick = function() {
        var f = Folder.selectDialog("选择根目录");
        if(f) { sourceFolder = f; lblFolder.text = f.fsName; }
    };
    
    btnRun.onClick = function() {
        if (!sourceFolder) { alert("请选择文件夹"); return; }
        
        config.resizeMode = chkResize.value;
        // 解析输入值 (空值转0)
        config.wVal = parseInt(etW.text) || 0;
        config.hVal = parseInt(etH.text) || 0;
        config.lVal = parseInt(etL.text) || 0;
        
        config.limitMode = chkLimit.value;
        config.maxMB = parseFloat(etMB.text);
        
        shouldRun = true; win.close();
    };
    btnCancel.onClick = function() { win.close(); };
    win.show();
    
    if (shouldRun) {
        var rootComp = new Folder(sourceFolder + "/compressed");
        if (!rootComp.exists) rootComp.create();
        var originalRuler = app.preferences.rulerUnits;
        app.preferences.rulerUnits = Units.PIXELS;
        app.displayDialogs = DialogModes.NO;
        var count = 0;
        
        processRec(sourceFolder);
        
        alert("处理完成: " + count);
        rootComp.execute();
        app.preferences.rulerUnits = originalRuler;
        app.displayDialogs = DialogModes.ALL;
        
        function processRec(folder) {
            var files = folder.getFiles();
            for (var i=0; i<files.length; i++) {
                var f = files[i];
                if (f instanceof Folder) {
                    if (f.name !== "compressed") processRec(f);
                } else if (/\.(jpg|png|tif|psd)$/i.test(f.name)) {
                    doCompress(f);
                    count++;
                }
            }
        }
        
        function doCompress(file) {
            try {
                var doc = app.open(file);
                
                // --- 尺寸调整核心逻辑 ---
                if (config.resizeMode) {
                    var w = config.wVal;
                    var h = config.hVal;
                    var l = config.lVal;
                    
                    if (w > 0 && h > 0) {
                        // 1. 同时有宽高 -> 强制拉伸 (忽略比例)
                        doc.resizeImage(UnitValue(w, "px"), UnitValue(h, "px"), null, ResampleMethod.BICUBIC);
                    } else if (w > 0) {
                        // 2. 只有宽 -> 定宽等比
                        doc.resizeImage(UnitValue(w, "px"), null, null, ResampleMethod.BICUBIC);
                    } else if (h > 0) {
                        // 3. 只有高 -> 定高等比
                        doc.resizeImage(null, UnitValue(h, "px"), null, ResampleMethod.BICUBIC);
                    } else if (l > 0) {
                        // 4. 只有长边 -> 限制长边等比 (原逻辑)
                        var curW = doc.width.value;
                        var curH = doc.height.value;
                        if (curW > l || curH > l) {
                            if (curW > curH) doc.resizeImage(UnitValue(l, "px"), null, null, ResampleMethod.BICUBIC);
                            else doc.resizeImage(null, UnitValue(l, "px"), null, ResampleMethod.BICUBIC);
                        }
                    }
                }
                
                var relPath = file.parent.fsName.substring(sourceFolder.fsName.length);
                var targetDir = new Folder(rootComp.fsName + relPath);
                if (!targetDir.exists) targetDir.create();
                var targetFile = new File(targetDir + "/" + file.name);
                var ext = file.name.split('.').pop().toLowerCase();
                
                if (config.limitMode && (ext === 'jpg' || ext === 'jpeg')) {
                    saveJPGWithLimit(doc, targetFile, config.maxMB);
                } else {
                    if (ext === 'png') { var o=new PNGSaveOptions(); o.compression=9; doc.saveAs(targetFile,o,true,Extension.LOWERCASE); }
                    else { var o=new JPEGSaveOptions(); o.quality=10; doc.saveAs(targetFile,o,true,Extension.LOWERCASE); }
                }
                doc.close(SaveOptions.DONOTSAVECHANGES);
            } catch(e) { try{doc.close(SaveOptions.DONOTSAVECHANGES);}catch(ex){} }
        }
        
        function saveJPGWithLimit(doc, file, maxMB) {
            var q = 10;
            var maxBytes = maxMB * 1024 * 1024;
            var opts = new JPEGSaveOptions();
            opts.quality = q;
            doc.saveAs(file, opts, true, Extension.LOWERCASE);
            while (file.length > maxBytes && q > 2) {
                q -= 1;
                opts.quality = q;
                doc.saveAs(file, opts, true, Extension.LOWERCASE);
            }
        }
    }
}