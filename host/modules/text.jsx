/*
    模块：文字高级修改
    包含：对齐、样式复制粘贴、文字方向、中英互译、大小写转换
*/

// --- 对齐功能 ---
// 分别居中（保持原有逻辑）
function Run_Align_CenterH() { alignToCanvas("AdCH"); }
function Run_Align_CenterV() { alignToCanvas("AdCV"); }

// 新增：整体居中 (通过临时编组实现)
function Run_Align_Group_CenterH() { alignGroupToCanvas("AdCH"); }
function Run_Align_Group_CenterV() { alignGroupToCanvas("AdCV"); }

function alignToCanvas(methodCharID) {
    if (app.documents.length === 0) return;
    var doc = app.activeDocument;
    
    // 如果没有选区，则全选画布
    var hadSelection = true;
    try {
        var sb = doc.selection.bounds;
    } catch(e) {
        hadSelection = false;
        doc.selection.selectAll();
    }
    
    var desc = new ActionDescriptor();
    var ref = new ActionReference();
    ref.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
    desc.putReference(charIDToTypeID("null"), ref);
    desc.putEnumerated(charIDToTypeID("Usng"), charIDToTypeID("ADSt"), charIDToTypeID(methodCharID));
    executeAction(charIDToTypeID("Algn"), desc, DialogModes.NO);
    
    if (!hadSelection) doc.selection.deselect();
}

function alignGroupToCanvas(methodCharID) {
    if (app.documents.length === 0) return;
    var doc = app.activeDocument;
    
    // 1. 尝试编组
    var grouped = groupSelectedLayers();
    
    // 2. 执行对齐
    alignToCanvas(methodCharID);
    
    // 3. 如果之前成功编组了，现在解组
    if (grouped) {
        ungroupActiveLayer();
    }
}

// 辅助：将当前选中的图层编组
function groupSelectedLayers() {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putClass(stringIDToTypeID("layerSection"));
        desc.putReference(charIDToTypeID("null"), ref);
        var ref2 = new ActionReference();
        ref2.putEnumerated(charIDToTypeID("Lyr "), charIDToTypeID("Ordn"), charIDToTypeID("Trgt"));
        desc.putReference(charIDToTypeID("From"), ref2);
        executeAction(charIDToTypeID("Mk  "), desc, DialogModes.NO);
        return true;
    } catch(e) {
        // 如果只有一个图层或无法编组，返回false
        return false;
    }
}

// 辅助：解组当前图层(组)
function ungroupActiveLayer() {
    try {
        var desc = new ActionDescriptor();
        var ref = new ActionReference();
        ref.putEnumerated( charIDToTypeID( "Lyr " ), charIDToTypeID( "Ordn" ), charIDToTypeID( "Trgt" ) );
        desc.putReference( charIDToTypeID( "null" ), ref );
        executeAction( stringIDToTypeID( "ungroupLayersEvent" ), desc, DialogModes.NO );
    } catch(e) {}
}

// --- 样式复制 ---
function Run_TextCopyStyle() {
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) { alert("请选择文字图层"); return; }
    
    var ti = layer.textItem;
    var s_font = ""; try { s_font = ti.font; } catch(e){}
    var s_size = 12; try { s_size = ti.size.value; } catch(e){}
    var s_hex = "000000"; 
    try {
        if (ti.color.typename === "RGBColor") s_hex = ti.color.rgb.hexValue;
        else s_hex = "000000"; 
    } catch(e){}

    var s_track = 0; try { s_track = ti.tracking; } catch(e){}
    var s_lead = "auto";
    try { if (ti.useAutoLeading === false) s_lead = ti.leading.value; } catch(e){}
    
    var s_just = ""; try { s_just = ti.justification.toString(); } catch(e){}
    var s_caps = ""; try { s_caps = ti.capitalization.toString(); } catch(e){}

    var jsonStr = "({";
    jsonStr += "font:'" + s_font + "',";
    jsonStr += "size:" + s_size + ",";
    jsonStr += "hex:'" + s_hex + "',";
    jsonStr += "tracking:" + s_track + ",";
    jsonStr += "leading:'" + s_lead + "',";
    if(s_just) jsonStr += "justification:" + s_just + ",";
    if(s_caps) jsonStr += "capitalization:" + s_caps;
    jsonStr += "})";
    
    $.setenv("PS_Toolbox_CopyStyle", jsonStr);

    try {
        var idCpFX = charIDToTypeID( "CpFX" );
        executeAction( idCpFX, undefined, DialogModes.NO );
    } catch(e) {}
}

function Run_TextPasteStyle() {
    var jsonStr = $.getenv("PS_Toolbox_CopyStyle");
    if (!jsonStr) { alert("⚠️ 粘贴失败：剪贴板为空。"); return; }
    
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) { alert("请选择文字图层"); return; }

    var win = new Window("palette", "提示");
    win.orientation = "column"; win.alignChildren = "center";
    var txt = win.add("statictext", undefined, "正在黏贴样式...");
    win.center(); win.show(); win.update();
    
    try {
        var ti = layer.textItem;
        var style = eval(jsonStr); 
        
        try { ti.font = style.font; } catch(e){}
        try { ti.size = new UnitValue(style.size, "px"); } catch(e){}
        try {
            var newColor = new SolidColor();
            newColor.rgb.hexValue = style.hex;
            ti.color = newColor;
        } catch(e){}
        try { ti.tracking = style.tracking; } catch(e){}
        try { 
            if (style.leading === "auto") ti.useAutoLeading = true;
            else ti.leading = new UnitValue(style.leading, "px");
        } catch(e){}
        try { if(style.justification) ti.justification = eval(style.justification); } catch(e){}
        try { if(style.capitalization) ti.capitalization = eval(style.capitalization); } catch(e){}

        try {
            var idPaFX = charIDToTypeID( "PaFX" );
            executeAction( idPaFX, undefined, DialogModes.NO );
        } catch(e) {}

        txt.text = "黏贴成功！";
        win.update();
        $.sleep(500); 
        win.close();

    } catch(e) {
        win.close();
        alert("❌ 粘贴失败: " + e.message);
    }
}

// --- 方向切换 ---
function Run_TextDirection_Toggle() {
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind === LayerKind.TEXT) {
        if (layer.textItem.direction === Direction.HORIZONTAL) {
            layer.textItem.direction = Direction.VERTICAL;
        } else {
            layer.textItem.direction = Direction.HORIZONTAL;
        }
    } else { alert("请选择文字图层"); }
}

// --- 中英互译 (标点修正) ---
function Run_TextLangSwitch() {
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) { alert("请选择文字图层"); return; }
    
    var txt = layer.textItem.contents;
    var map = { ',': '，', '.': '。', '?': '？', '!': '！', ':': '：', ';': '；', '(': '（', ')': '）' };
    var reverseMap = {};
    for (var key in map) reverseMap[map[key]] = key;
    
    var enCount = 0; var cnCount = 0;
    for (var i=0; i<txt.length; i++) {
        var c = txt.charAt(i);
        if (map[c]) enCount++;
        if (reverseMap[c]) cnCount++;
    }
    
    var targetIsCN = true;
    if (enCount === 0 && cnCount === 0) {
        try { if (layer.textItem.language === Language.CHINESE) targetIsCN = false; } catch(e){}
    } else {
        targetIsCN = (enCount >= cnCount);
    }
    
    var res = "";
    for (var i=0; i<txt.length; i++) {
        var c = txt.charAt(i);
        if (targetIsCN && map[c]) res += map[c];
        else if (!targetIsCN && reverseMap[c]) res += reverseMap[c];
        else res += c;
    }
    layer.textItem.contents = res;
    
    try {
        if (targetIsCN) layer.textItem.language = Language.CHINESE;
        else layer.textItem.language = Language.ENGLISHUSA;
    } catch(e){}
}

// --- 大小写 ---
function Run_TextCase_Sentence() { changeCase("sentence"); }
function Run_TextCase_Title() { changeCase("title"); }

function changeCase(type) {
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) { alert("请选择文字图层"); return; }
    var txt = layer.textItem.contents;
    
    if (type === "sentence") {
        layer.textItem.contents = txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase();
    } else if (type === "title") {
        layer.textItem.contents = txt.replace(/\w\S*/g, function(txt){
            return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
        });
    }
}

// --- 供前端翻译调用的接口 ---
function Get_Selected_Layer_Text() {
    if (app.documents.length === 0) return "null";
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) return "null";
    return layer.textItem.contents;
}

function Set_Selected_Layer_Text(newTxt) {
    if (app.documents.length === 0) return;
    var layer = app.activeDocument.activeLayer;
    if (layer.kind !== LayerKind.TEXT) return;
    layer.textItem.contents = newTxt;
}