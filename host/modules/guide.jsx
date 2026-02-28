/*
    模块：参考线工具
    包含：快速定位、自定义边距、网格生成、清除参考线
*/

function Run_Guide_Left() { addGuide("V", 0); }

function Run_Guide_Right() { 
    if(!app.documents.length) return; 
    addGuide("V", app.activeDocument.width.value); 
}

function Run_Guide_CenterV() { 
    if(!app.documents.length) return; 
    addGuide("V", app.activeDocument.width.value / 2); 
}

function Run_Guide_Top() { addGuide("H", 0); }

function Run_Guide_Bottom() { 
    if(!app.documents.length) return; 
    addGuide("H", app.activeDocument.height.value); 
}

function Run_Guide_CenterH() { 
    if(!app.documents.length) return; 
    addGuide("H", app.activeDocument.height.value / 2); 
}

function Run_Guide_CustomMargin(args) {
    if(!app.documents.length) return;
    var doc = app.activeDocument;
    var parts = args.split(",");
    var t = parseFloat(parts[0]);
    var b = parseFloat(parts[1]);
    var l = parseFloat(parts[2]);
    var r = parseFloat(parts[3]);
    var w = doc.width.value;
    var h = doc.height.value;
    if(!isNaN(t)) addGuide("H", t);
    if(!isNaN(b)) addGuide("H", h - b);
    if(!isNaN(l)) addGuide("V", l);
    if(!isNaN(r)) addGuide("V", w - r);
}

// 新增：四周统一边距
function Run_Guide_MarginAll(val) {
    if(!app.documents.length) return;
    var doc = app.activeDocument;
    var m = parseFloat(val);
    var w = doc.width.value;
    var h = doc.height.value;
    
    if(!isNaN(m)) {
        addGuide("H", m);       // Top
        addGuide("H", h - m);   // Bottom
        addGuide("V", m);       // Left
        addGuide("V", w - m);   // Right
    }
}

function Run_Guide_Grid(args) {
    if(!app.documents.length) return;
    var doc = app.activeDocument;
    var parts = args.split(",");
    var rows = parseInt(parts[0]);
    var cols = parseInt(parts[1]);
    var w = doc.width.value;
    var h = doc.height.value;
    if (!isNaN(rows) && rows > 1) {
        var stepH = h / rows;
        for (var i = 1; i < rows; i++) addGuide("H", stepH * i);
    }
    if (!isNaN(cols) && cols > 1) {
        var stepW = w / cols;
        for (var i = 1; i < cols; i++) addGuide("V", stepW * i);
    }
}

function Run_Guide_ClearAll() {
    if(!app.documents.length) return;
    var doc = app.activeDocument;
    for(var i = doc.guides.length - 1; i >= 0; i--) doc.guides[i].remove();
}

function addGuide(dir, pos) {
    if (app.documents.length === 0) return;
    var d = (dir === "V") ? Direction.VERTICAL : Direction.HORIZONTAL;
    app.activeDocument.guides.add(d, UnitValue(pos, "px"));
}