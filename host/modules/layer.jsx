/*
    模块：图层管理 (2025 终极稳健版 v14 - 修复解锁逻辑)
    包含：
    1. 普通图层 重命名
    2. 全局递归清理
    3. 自动化锁定/解锁 (核心修复：解决组嵌套和命令不可用报错)
*/

// =================================================================================
// 通用：撤销 (后退一步)
// =================================================================================
function Run_Universal_Undo() {
    try {
        var idslct = charIDToTypeID("slct");
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated(charIDToTypeID("HstS"), charIDToTypeID("Ordn"), charIDToTypeID("Prvs"));
        desc.putReference(charIDToTypeID("null"), ref);
        executeAction(idslct, desc, DialogModes.NO);
    } catch(e) {}
}

// =================================================================================
// 图层重命名区域
// =================================================================================

// 批量添加前缀/后缀
function Run_Layer_Rename_Fix(jsonArgs) {
    if (app.documents.length === 0) return;
    var args = JSON.parse(jsonArgs);
    var prefix = args.prefix || "";
    var suffix = args.suffix || "";
    if (!prefix && !suffix) return;

    var sortedLayers = getSelectedLayersSorted();
    if (sortedLayers.length === 0) { alert("请先在图层面板选择至少一个图层！"); return; }

    app.activeDocument.suspendHistory("批量添加前后缀", "processRenameFix_Core(" + JSON.stringify(sortedLayers) + ", '" + prefix + "', '" + suffix + "')");
}

function processRenameFix_Core(layerData, prefix, suffix) {
    var idsToReselect = [];
    
    for (var i = 0; i < layerData.length; i++) {
        var id = layerData[i].id;
        idsToReselect.push(id);
        
        makeActiveLayerByID(id);
        var layerRef = null;
        try { layerRef = app.activeDocument.activeLayer; } catch(e) { continue; }

        unlockParentFolders(layerRef);
        makeActiveLayerByID(id);
        prepareActiveLayerForEdit(layerRef);

        var curName = getActiveLayerName_AM();
        if (!curName) { try { curName = layerRef.name; } catch(e){} }
        
        var newName = prefix + (curName || "Layer") + suffix;
        renameActiveLayer_Robust(newName);
    }
    
    reselectLayersByIDs(idsToReselect);
}

// 批量重命名 + 序号
function Run_Layer_Rename_Seq(baseName) {
    if (!baseName || app.documents.length === 0) return;
    
    var sortedLayers = getSelectedLayersSorted();
    if (sortedLayers.length === 0) { alert("请先在图层面板选择图层！"); return; }

    app.activeDocument.suspendHistory("批量序号重命名", "processRenameSeq_Core(" + JSON.stringify(sortedLayers) + ", '" + baseName + "')");
}

function processRenameSeq_Core(layerData, baseName) {
    var idsToReselect = [];
    
    for (var i = 0; i < layerData.length; i++) {
        var id = layerData[i].id;
        idsToReselect.push(id);

        makeActiveLayerByID(id);
        var layerRef = null;
        try { layerRef = app.activeDocument.activeLayer; } catch(e) { continue; }

        unlockParentFolders(layerRef);
        makeActiveLayerByID(id);
        prepareActiveLayerForEdit(layerRef);
        
        renameActiveLayer_Robust(baseName + "_" + pad2(i + 1));
    }
    
    reselectLayersByIDs(idsToReselect);
}

function pad2(n) { return n < 10 ? "0" + n : n; }

// --- 核心操作辅助函数 ---

function unlockParentFolders(layer) {
    try {
        var parent = layer.parent;
        while (parent && parent.typename == "LayerSet") {
             // 仅尝试 DOM 属性修改，用于重命名时的简单检查
             // 复杂的全解锁逻辑由下方的 ActionManager 接管
             if (parent.allLocked) parent.allLocked = false;
             if (!parent.visible) parent.visible = true;
             parent = parent.parent;
        }
    } catch(e) {}
}

function prepareActiveLayerForEdit(layer) {
    try {
        if (layer.isBackgroundLayer) layer.isBackgroundLayer = false;
        if (!layer.visible) layer.visible = true;
        
        var supportsPixelLock = (layer.kind == LayerKind.NORMAL);

        unlockActiveLayer_AM(supportsPixelLock);
    } catch(e) {}
}

// 核心解锁函数 (ActionManager)
function unlockActiveLayer_AM(fullUnlock) {
    try {
        var idsetd = charIDToTypeID( "setd" );
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( charIDToTypeID( "null" ), ref );
        
        var layerDesc = new ActionDescriptor();
        var idlayerLocking = stringIDToTypeID( "layerLocking" );
        var lockDesc = new ActionDescriptor();
        
        // 只有像素图层才有这些细分锁
        if (fullUnlock) {
            lockDesc.putBoolean( stringIDToTypeID( "protectComposite" ), false );
            lockDesc.putBoolean( stringIDToTypeID( "protectTransparency" ), false );
        }
        
        // 所有图层（包括组）都有这些锁
        lockDesc.putBoolean( stringIDToTypeID( "protectPosition" ), false );
        lockDesc.putBoolean( stringIDToTypeID( "protectAll" ), false ); // 解除全部锁定
        
        layerDesc.putObject( idlayerLocking, idlayerLocking, lockDesc );
        desc.putObject( charIDToTypeID( "T   " ), charIDToTypeID( "Lyr " ), layerDesc );
        executeAction( idsetd, desc, DialogModes.NO );
    } catch(e) {}
}

function renameActiveLayer_Robust(newName) {
    var success = false;
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        desc.putReference(charIDToTypeID("null"), ref);
        var nameDesc = new ActionDescriptor();
        nameDesc.putString(charIDToTypeID("Nm  "), newName);
        desc.putObject(charIDToTypeID("T   "), charIDToTypeID("Lyr "), nameDesc);
        executeAction(charIDToTypeID("setd"), desc, DialogModes.NO);
        success = true;
    } catch(e) { success = false; }

    if (!success) {
        try { app.activeDocument.activeLayer.name = newName; } catch(e) {}
    }
}

function getActiveLayerName_AM() {
    try {
        var ref = new ActionReference();
        ref.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        var desc = executeActionGet(ref);
        return desc.getString(charIDToTypeID("Nm  "));
    } catch(e) { return null; }
}

function getSelectedLayersSorted() {
    var layers = [];
    try {
        var ref = new ActionReference();
        ref.putEnumerated(charIDToTypeID("Dcmn"), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        var desc = executeActionGet(ref);
        
        if (desc.hasKey(stringIDToTypeID("targetLayers"))) {
            var list = desc.getList(stringIDToTypeID("targetLayers"));
            for (var i = 0; i < list.count; i++) {
                try {
                    var itemRef = list.getReference(i);
                    var itemDesc = executeActionGet(itemRef);
                    var id = itemDesc.getInteger(charIDToTypeID("LyrI"));
                    var idx = itemDesc.getInteger(charIDToTypeID("ItmI"));
                    layers.push({id: id, index: idx});
                } catch(e) {}
            }
        } else {
            var ref2 = new ActionReference();
            ref2.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
            var desc2 = executeActionGet(ref2);
            layers.push({
                id: desc2.getInteger(charIDToTypeID("LyrI")), 
                index: desc2.getInteger(charIDToTypeID("ItmI"))
            });
        }
    } catch(e) {}

    layers.sort(function(a, b) { return b.index - a.index; });
    return layers;
}

// =================================================================================
// 图层操作区域
// =================================================================================

// 强制删除图层 (ActionManager 版)
function forceDeleteLayer_AM(layer) {
    try {
        var id = layer.id;
        unlockParentFolders(layer);
        makeActiveLayerByID(id);
        unlockActiveLayer_AM(true); 
        deleteActiveLayer_AM();
    } catch(e) {
        try { layer.remove(); } catch(ex) {}
    }
}

function deleteActiveLayer_AM() {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( charIDToTypeID( "null" ), ref );
        executeAction( charIDToTypeID( "Dlt " ), desc, DialogModes.NO );
    } catch(e) {}
}

// 删除空图层
function Run_Layer_DelEmpty() {
    if (!app.documents.length) return;
    
    var originalMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;
    
    try {
        app.activeDocument.suspendHistory("删除空图层", "processDelEmpty()");
    } catch(e) {
    } finally {
        app.displayDialogs = originalMode;
    }
}

function processDelEmpty() { recursiveDeleteEmpty(app.activeDocument); }

function recursiveDeleteEmpty(parent) {
    for (var i = parent.layers.length - 1; i >= 0; i--) {
        var layer = parent.layers[i];
        if (layer.typename == "LayerSet") {
            recursiveDeleteEmpty(layer);
        } else {
            if (layer.kind == LayerKind.NORMAL) {
                try {
                    var b = layer.bounds;
                    var w = b[2].value - b[0].value;
                    var h = b[3].value - b[1].value;
                    if (w <= 0 || h <= 0) {
                        forceDeleteLayer_AM(layer);
                    }
                } catch(e) {}
            }
        }
    }
}

// 删除隐藏图层
function Run_Layer_DelHidden() {
    if (!app.documents.length) return;
    
    var originalMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;

    try {
        app.activeDocument.suspendHistory("删除隐藏图层", "processDelHidden()");
    } catch(e) {
    } finally {
        app.displayDialogs = originalMode;
    }
}

function processDelHidden() { recursiveDeleteHidden(app.activeDocument); }

function recursiveDeleteHidden(parent) {
    for (var i = parent.layers.length - 1; i >= 0; i--) {
        var layer = parent.layers[i];
        if (!layer.visible) {
            forceDeleteLayer_AM(layer);
        } else if (layer.typename == "LayerSet") {
            recursiveDeleteHidden(layer);
        }
    }
}

// =================================================================================
// 核心修复：解锁所有图层模块 (ActionManager 驱动)
// =================================================================================

function Run_Layer_UnlockAll() {
    if (!app.documents.length) return;
    
    // 记录当前选中的图层ID，以便结束后恢复
    var savedIDs = [];
    try {
        var sorted = getSelectedLayersSorted();
        for(var i=0; i<sorted.length; i++) savedIDs.push(sorted[i].id);
    } catch(e){}

    var originalDialogMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;

    try {
        app.activeDocument.suspendHistory("解锁所有图层", "processUnlockAll_Robust()");
    } catch(e) {
        alert("解锁过程出错: " + e);
    } finally {
        app.displayDialogs = originalDialogMode;
    }
    
    // 尝试恢复选中状态
    if (savedIDs.length > 0) {
        reselectLayersByIDs(savedIDs);
    }
}

function processUnlockAll_Robust() {
    // 从文档根节点开始递归
    recursiveUnlock_AM(app.activeDocument);
}

// 递归解锁核心逻辑
// 策略：自顶向下。父级组必须先解锁，才能进入子级。
// 必须使用 makeActiveLayerByID 选中后，用 AM 命令解锁，防止 DOM 属性修改报错
function recursiveUnlock_AM(parent) {
    // 使用正序遍历（自顶向下），确保先处理父级
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        
        // 跳过背景层（背景层无法常规解锁，除非转为Layer0）
        if (layer.isBackgroundLayer) continue;

        try {
            // 1. 强制选中该图层 (最关键的一步，避免“命令不可用”)
            makeActiveLayerByID(layer.id);
            
            // 2. 确保图层可见 (隐藏图层在某些版本PS中无法执行解锁命令)
            if (!layer.visible) layer.visible = true;

            // 3. 执行强力解锁 (ActionManager)
            // kind check: 普通图层可能有像素锁，组只有全锁/位移锁
            var isPixelLayer = (layer.typename == "ArtLayer" && layer.kind == LayerKind.NORMAL);
            unlockActiveLayer_AM(isPixelLayer);

        } catch(e) {
            // 即使单个图层失败，也继续尝试下一个
        }

        // 4. 如果是组，递归进入
        if (layer.typename == "LayerSet") {
            recursiveUnlock_AM(layer);
        }
    }
}

// =================================================================================
// 锁定模块 (保持原样)
// =================================================================================

function Run_Layer_LockAll() {
    if (!app.documents.length) return;
    
    var savedIDs = [];
    try {
        var sorted = getSelectedLayersSorted();
        for(var i=0; i<sorted.length; i++) savedIDs.push(sorted[i].id);
    } catch(e) {}

    if (savedIDs.length === 0) {
        try {
            app.activeDocument.activeLayer = app.activeDocument.layers[0];
        } catch(e) {}
    }

    var originalDialogMode = app.displayDialogs;
    app.displayDialogs = DialogModes.NO;

    try {
        app.activeDocument.suspendHistory("锁定所有图层", "recursiveLock(app.activeDocument)");
    } catch(e) {
    } finally {
        app.displayDialogs = originalDialogMode;
    }
    
    try {
        var doc = app.activeDocument;
        if (doc.layers.length > 0) {
            var firstLayer = doc.layers[0];
            if (firstLayer.visible && !firstLayer.isBackgroundLayer && !firstLayer.allLocked) {
                try { firstLayer.allLocked = true; } catch(err) {}
            }
        }
    } catch(e) {}

    if (savedIDs.length > 0) {
        reselectLayersByIDs(savedIDs);
    } else {
        deselectAllLayers();
    }
}

function recursiveLock(parent) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        
        if (layer.isBackgroundLayer) continue;
        
        if (layer.visible) {
            try { layer.allLocked = true; } catch(e) {}
        }
        
        if (layer.typename == "LayerSet") recursiveLock(layer);
    }
}

// =================================================================================
// 选择模块
// =================================================================================

function Run_Layer_SelectName(nameStr) {
    forceDocFocus(); 
    if (!app.documents.length || !nameStr) return;
    deselectAllLayers();
    recursiveSelect(app.activeDocument, "NAME", nameStr);
}

function Run_Layer_SelectType(typeStr) {
    forceDocFocus();
    if (!app.documents.length) return;
    deselectAllLayers();
    recursiveSelect(app.activeDocument, "TYPE", typeStr);
}

function recursiveSelect(parent, mode, criteria) {
    for (var i = 0; i < parent.layers.length; i++) {
        var layer = parent.layers[i];
        var match = false;
        if (mode === "NAME") {
            if (layer.name.indexOf(criteria) !== -1) match = true;
        } else if (mode === "TYPE") {
            if (criteria === "TEXT" && layer.kind == LayerKind.TEXT) match = true;
            else if (criteria === "SMART" && layer.kind == LayerKind.SMARTOBJECT) match = true;
            else if (criteria === "SHAPE") {
                 if (layer.kind == LayerKind.SOLIDFILL || layer.kind == LayerKind.GRADIENTFILL || layer.kind == LayerKind.PATTERNFILL) match = true;
            }
        }
        if (match) addToSelection(layer.name);
        if (layer.typename == "LayerSet") recursiveSelect(layer, mode, criteria);
    }
}

function forceDocFocus() {
    if (app.documents.length === 0) return false;
    try {
        app.activeDocument.activeLayer = app.activeDocument.layers[0];
        return true;
    } catch(e) {
        return app.documents.length > 0;
    }
}

function makeActiveLayerByID(id) {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putIdentifier(charIDToTypeID("Lyr "), id);
        desc.putReference(charIDToTypeID("null"), ref);
        executeAction(charIDToTypeID("slct"), desc, DialogModes.NO);
    } catch(e) {}
}

function reselectLayersByIDs(ids) {
    deselectAllLayers();
    for (var i = 0; i < ids.length; i++) {
        try {
            var desc = new ActionDescriptor();
            var ref = new ActionReference();
            ref.putIdentifier(charIDToTypeID("Lyr "), ids[i]);
            desc.putReference(charIDToTypeID("null"), ref);
            desc.putEnumerated(stringIDToTypeID("selectionModifier"), stringIDToTypeID("selectionModifierType"), stringIDToTypeID("addToSelection"));
            executeAction(charIDToTypeID("slct"), desc, DialogModes.NO);
        } catch(e) {}
    }
}

function deselectAllLayers() {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( charIDToTypeID( "null" ), ref );
        executeAction( stringIDToTypeID( "selectNoLayers" ), desc, DialogModes.NO );
    } catch(e) {}
}

function addToSelection(layerName) {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putName(charIDToTypeID("Lyr "), layerName);
        desc.putReference(charIDToTypeID("null"), ref);
        desc.putEnumerated(stringIDToTypeID("selectionModifier"), stringIDToTypeID("selectionModifierType"), stringIDToTypeID("addToSelection"));
        executeAction(charIDToTypeID("slct"), desc, DialogModes.NO);
    } catch(e) {}
}