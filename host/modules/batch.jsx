/*
    模块：批量套版
    包含：获取图层信息、路径、读取CSV、生成逻辑、导出模板
*/

function Get_Selected_Layer_Info() {
    if (app.documents.length === 0) return "null";
    try {
        var layer = app.activeDocument.activeLayer;
        var kindVal = "LayerKind.NORMAL"; // 默认当作图片
        
        try {
            if (layer.kind == LayerKind.TEXT) kindVal = "LayerKind.TEXT";
        } catch(e) {
            // 图层组没有kind属性，按图片处理
            if (layer.typename == "LayerSet") kindVal = "LayerKind.NORMAL"; 
        }
        
        var info = {
            name: layer.name,
            kind: kindVal
        };
        return JSON.stringify(info);
    } catch(e) {
        return JSON.stringify({ name: "Error", kind: "Error: " + e.message });
    }
}

function Get_Doc_Path() {
    if (app.documents.length === 0) return "null";
    try {
        var doc = app.activeDocument;
        var info = { path: doc.path.fsName, name: doc.name };
        return JSON.stringify(info);
    } catch(e) { return "null"; }
}

// 新增：导出 CSV 模板
function Export_CSV_Template(headerStr) {
    if (app.documents.length === 0) return "请先打开一个 PSD 文档以便确定保存位置。";
    try {
        var doc = app.activeDocument;
        var docPath = "";
        try { docPath = doc.path.fsName; } catch(e) { return "文档未保存，请先保存 PSD 文档。"; }
        
        var baseName = doc.name.replace(/\.[^\.]+$/, "");
        var csvName = baseName + "_excel模板.csv";
        var file = new File(docPath + "/" + csvName);
        
        file.encoding = "UTF-8";
        file.open("w");
        // 添加 BOM (Byte Order Mark) 以防止 Excel 打开 UTF-8 CSV 时乱码
        file.write("\uFEFF"); 
        file.write(headerStr);
        file.close();
        
        return "success";
    } catch(e) {
        return "导出失败: " + e.message;
    }
}

function Read_CSV_Content(path, encodingArg) {
    var f = new File(path);
    if (!f.exists) return JSON.stringify({ status: "error", data: "File not found" });
    
    // 如果前端传了明确的编码，就用前端的；否则自动检测
    var enc = encodingArg || "AUTO";

    if (enc === "AUTO") {
        f.encoding = "BINARY";
        f.open("r");
        var header = f.read(3);
        f.close();
        
        var isUTF8 = false;
        if (header && header.length >= 3) {
            if (header.charCodeAt(0) == 0xEF && header.charCodeAt(1) == 0xBB && header.charCodeAt(2) == 0xBF) {
                isUTF8 = true;
            }
        }
        enc = isUTF8 ? "UTF-8" : "DEFAULT";
    }

    f.encoding = enc;
    f.open("r");
    var content = f.read();
    f.close();
    
    return JSON.stringify({ status: "success", data: content });
}

function Run_Batch_Generator(jsonArgs) {
    var debugLog = "";
    var successCount = 0;
    try {
        var args = JSON.parse(jsonArgs);
        var vars = args.vars;
        var data = args.data;
        var headers = args.headers; // 新增：接收表头数组，用于定位最后一列
        var config = args.config;
        var doc = app.activeDocument;
        
        var missingLayers = [];
        for (var v = 0; v < vars.length; v++) {
            var layer = findLayerRecursively(doc, vars[v].layerName);
            if (!layer) missingLayers.push(vars[v].layerName);
        }
        if (missingLayers.length > 0) {
            alert("❌ 错误：找不到图层: \n" + missingLayers.join("\n"));
            return "error";
        }

        var docName = doc.name.replace(/\.[^\.]+$/, "");
        var outputBase = (config.customPath && config.customPath.length > 2) ? config.customPath : doc.path.fsName;
        var folderName = config.folderName ? config.folderName : docName;
        var targetFolder = new Folder(outputBase + "/" + folderName);
        if (!targetFolder.exists) targetFolder.create();
        
        var initialState = doc.activeHistoryState;

        for (var i = 0; i < data.length; i++) {
            var row = data[i];
            
            // 获取每行的图片根路径 (规则：最后一列)
            // 这样不同行的图片可以来自不同文件夹，或者如果很多行都一样，Excel里拉一下即可
            var rowImgBasePath = "";
            if (headers && headers.length > 0) {
                var lastColName = headers[headers.length - 1];
                rowImgBasePath = row[lastColName];
            }
            
            for (var v = 0; v < vars.length; v++) {
                var variable = vars[v];
                var val = row[variable.name];
                
                if (val === undefined || val === null || val === "") continue;
                
                try {
                    var layer = findLayerRecursively(doc, variable.layerName);
                    
                    if (layer) {
                        if (variable.type === "文字") {
                            if (layer.kind === LayerKind.TEXT) {
                                layer.textItem.contents = val + ""; 
                                successCount++;
                            }
                        } else {
                            // 图片替换逻辑
                            doc.activeLayer = layer; // 选中图层
                            var imgFull = "";
                            
                            // 逻辑更新：
                            // 1. 如果单元格内已经是绝对路径 (包含 : 或 / 开头)，直接用
                            // 2. 否则组合：[最后一列的路径] + [单元格文件名]
                            if (val.toString().indexOf(":") > 0 || val.toString().indexOf("/") === 0) {
                                imgFull = val;
                            } else {
                                // 优先使用行内路径，兜底使用全局路径(虽然UI上取消了，但为了兼容性保留)
                                var basePath = rowImgBasePath || config.imgBasePath || "";
                                var cleanPath = basePath.replace(/\\/g, "/");
                                // 补全斜杠
                                if(cleanPath && cleanPath.charAt(cleanPath.length-1) !== "/") cleanPath += "/";
                                imgFull = cleanPath + val;
                            }
                            
                            var imgFile = new File(imgFull);
                            if (imgFile.exists) {
                                var isSmart = false;
                                try { isSmart = (layer.kind === LayerKind.SMARTOBJECT); } catch(e){}
                                replaceSmartObject(imgFile);
                                if (!isSmart) {
                                    try { layer.remove(); } catch(e) { layer.visible = false; }
                                }
                                successCount++;
                            } else {
                                debugLog += "[第" + (i+1) + "行] 图片缺失: " + imgFull + "\n";
                            }
                        }
                    }
                } catch(err) {
                    debugLog += "[第" + (i+1) + "行] " + err.message + "\n";
                }
            }
            
            var suffix = "_" + pad(i+1, 3);
            var baseFileName = docName + suffix;
            
            if (config.savePsd) {
                var psdFile = new File(targetFolder + "/" + baseFileName + ".psd");
                doc.saveAs(psdFile, new PhotoshopSaveOptions(), true, Extension.LOWERCASE);
            }
            
            if (config.format === "png") {
                var pngOpts = new PNGSaveOptions();
                pngOpts.compression = 5;
                doc.saveAs(new File(targetFolder + "/" + baseFileName + ".png"), pngOpts, true, Extension.LOWERCASE);
            } else {
                var jpgOpts = new JPEGSaveOptions();
                jpgOpts.quality = 10;
                doc.saveAs(new File(targetFolder + "/" + baseFileName + ".jpg"), jpgOpts, true, Extension.LOWERCASE);
            }
            
            doc.activeHistoryState = initialState;
        }
        
        if (successCount === 0 && debugLog === "") {
             alert("⚠️ 警告：套版结束但未修改任何内容。\n请检查 CSV 表头名称是否与变量名完全一致（注意空格）。");
        } else if (debugLog !== "") {
            alert("套版完成，但有错误：\n" + debugLog);
        }
        
        return "done";
    } catch(e) {
        alert("严重错误: " + e);
        return "error";
    }
}

function findLayerRecursively(root, name) {
    try {
        var layer = root.artLayers.getByName(name);
        return layer;
    } catch(e) {
        for (var i = 0; i < root.layerSets.length; i++) {
            var res = findLayerRecursively(root.layerSets[i], name);
            if (res) return res;
        }
    }
    return null;
}

function replaceSmartObject(fileRef) {
    try {
        var idPlc = charIDToTypeID( "Plc " ); 
        var desc = new ActionDescriptor(); 
        desc.putInteger( charIDToTypeID( "Idnt" ), 2 ); 
        desc.putPath( charIDToTypeID( "null" ), fileRef ); 
        desc.putEnumerated( charIDToTypeID( "FTcs" ), charIDToTypeID( "QCSt" ), charIDToTypeID( "Qcsa" ) ); 
        var idOfst = charIDToTypeID( "Ofst" ); 
        var desc2 = new ActionDescriptor(); 
        desc2.putUnitDouble( charIDToTypeID( "Hrzn" ), charIDToTypeID( "#Pxl" ), 0.000000 ); 
        desc2.putUnitDouble( charIDToTypeID( "Vrtc" ), charIDToTypeID( "#Pxl" ), 0.000000 ); 
        desc.putObject( idOfst, charIDToTypeID( "Ofst" ), desc2 ); 
        executeAction( idPlc, desc, DialogModes.NO );
    } catch(e) {
        app.open(fileRef);
        var tempDoc = app.activeDocument;
        tempDoc.selection.selectAll();
        tempDoc.selection.copy();
        tempDoc.close(SaveOptions.DONOTSAVECHANGES);
        app.activeDocument.paste();
    }
}

function pad(n, width) {
    n = n + '';
    return n.length >= width ? n : new Array(width - n.length + 1).join('0') + n;
}