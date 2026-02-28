// =========================================================
// 🚀 批量套版核心前端逻辑 (Batch Generator)
// =========================================================

var batchState = {
    vars: [], // [{name: "CSV列名", layerName: "图层名", type: "文字/图片"}]
    csvData: [],
    csvHeaders: [], // 保存CSV表头，用于识别最后一列
    csvPath: "",
    imgPath: ""
};

// 1. 导出 Excel 模板
function batchExportTemplate() {
    if (batchState.vars.length === 0) {
        alert("请先添加至少一个变量！");
        return;
    }
    
    // 构建表头: 变量名1, 变量名2, ..., 图片文件夹路径
    var headers = batchState.vars.map(function(v) { return v.name; });
    headers.push("图片文件夹路径");
    
    var headerStr = headers.join(",");
    
    // 调用后端保存文件
    csInterface.evalScript('Export_CSV_Template("' + headerStr + '")', function(res) {
        if (res === "success") {
            alert("✅ 模板已导出到 PSD 同级目录！\n文件名后缀为 _excel模板.csv");
        } else {
            alert(res);
        }
    });
}

// 2. 选择 CSV 文件
function batchSelectCSV() {
    var res = window.cep.fs.showOpenDialog(false, false, "选择CSV数据文件", null, ["csv", "txt"]);
    if (res.data && res.data.length > 0) {
        var path = res.data[0];
        // 解决 Windows 路径反斜杠问题
        path = path.replace(/\\/g, "/");
        batchState.csvPath = path;
        document.getElementById('csv-path-display').innerText = path.split("/").pop();
        
        // 调用后端读取 (因为后端处理了 BOM 和编码)
        csInterface.evalScript('Read_CSV_Content("' + path + '")', function(resStr) {
            try {
                var resObj = JSON.parse(resStr);
                if (resObj.status === "success") {
                    parseCSV(resObj.data);
                } else {
                    alert("读取失败: " + resObj.data);
                }
            } catch(e) { console.error(e); }
        });
    }
}

// 简易 CSV 解析器 (支持引号)
function parseCSV(text) {
    // 统一换行符
    text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var lines = text.split("\n");
    var headers = [];
    var data = [];
    
    // 辅助函数：解析一行 CSV (处理双引号)
    function parseLine(line) {
        var res = [];
        var cursor = 0;
        var inQuote = false;
        var token = "";
        for (var i = 0; i < line.length; i++) {
            var c = line[i];
            if (c === '"') {
                if (inQuote && line[i+1] === '"') { // 转义引号
                    token += '"'; i++;
                } else {
                    inQuote = !inQuote;
                }
            } else if (c === ',' && !inQuote) {
                res.push(token); token = "";
            } else {
                token += c;
            }
        }
        res.push(token);
        return res;
    }

    if (lines.length > 0) {
        headers = parseLine(lines[0]);
        // 清理空白列头
        headers = headers.map(function(h){ return h.trim(); });
        // 保存表头供后续使用
        batchState.csvHeaders = headers;

        for (var i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            var rowArr = parseLine(lines[i]);
            var rowObj = {};
            for (var k = 0; k < headers.length; k++) {
                rowObj[headers[k]] = rowArr[k] || "";
            }
            data.push(rowObj);
        }
    }

    batchState.csvData = data;
    renderPreviewTable(headers, data);
}

function renderPreviewTable(headers, data) {
    var container = document.getElementById('data-preview');
    if (!data || data.length === 0) {
        container.innerHTML = '<div style="padding:10px;text-align:center;color:#666;">无有效数据</div>';
        return;
    }

    var html = '<table class="preview-table"><thead><tr>';
    headers.forEach(function(h) { html += '<th>' + h + '</th>'; });
    html += '</tr></thead><tbody>';
    
    // 只显示前 10 条
    var maxShow = Math.min(data.length, 10);
    for (var i = 0; i < maxShow; i++) {
        html += '<tr>';
        headers.forEach(function(h) { html += '<td>' + (data[i][h] || "") + '</td>'; });
        html += '</tr>';
    }
    html += '</tbody></table>';
    
    if (data.length > 10) {
        html += '<div style="text-align:center; color:#666; font-size:10px; padding:2px;">... 共 ' + data.length + ' 条数据 ...</div>';
    }
    
    container.innerHTML = html;
}

// 3. 变量绑定逻辑
function batchAddVarFromActive() {
    csInterface.evalScript("Get_Selected_Layer_Info()", function(res) {
        var layerInfo = JSON.parse(res);
        if (!layerInfo || layerInfo.name === "Error") {
            alert("请先在 PS 中选中一个图层");
            return;
        }
        
        // 默认猜测：如果 layer.name 在 csv 表头里，直接用
        // 这里简单处理：CSV 列名默认填 layer.name
        var typeStr = (layerInfo.kind && layerInfo.kind.indexOf("TEXT") > -1) ? "文字" : "图片";
        
        batchState.vars.push({
            name: layerInfo.name, // CSV列名
            layerName: layerInfo.name, // PS图层名
            type: typeStr
        });
        renderBatchVars();
    });
}

function removeBatchVar(index) {
    batchState.vars.splice(index, 1);
    renderBatchVars();
}

function updateBatchVar(index, field, val) {
    batchState.vars[index][field] = val;
}

function renderBatchVars() {
    var container = document.getElementById('var-list');
    if (batchState.vars.length === 0) {
        container.innerHTML = '<div class="empty-tip">请在PS中选中图层，然后点击右上角“绑定选中图层”</div>';
        return;
    }
    
    var html = '';
    batchState.vars.forEach(function(v, idx) {
        html += '<div class="var-item">';
        
        // 左侧信息
        html += '<div class="var-info">';
        // 第一行：CSV列名输入
        html += '<div class="input-group" style="border:none; background:none; padding:0;">';
        html += '<span style="width:30px;">列名:</span>';
        html += '<input class="var-name-input" value="' + v.name + '" onchange="updateBatchVar(' + idx + ', \'name\', this.value)" placeholder="CSV中的列名">';
        html += '</div>';
        
        // 第二行：PS图层名输入 + 类型
        html += '<div style="display:flex; align-items:center;">';
        html += '<span class="var-layer" style="margin-right:5px;">图层:</span>';
        html += '<input class="var-name-input" style="width:60px; font-size:10px; color:#aaa;" value="' + v.layerName + '" onchange="updateBatchVar(' + idx + ', \'layerName\', this.value)">';
        html += '<span class="var-layer" style="margin-left:5px; color:#4caf50;">[' + v.type + ']</span>';
        html += '</div>';
        html += '</div>'; // end var-info
        
        // 删除按钮
        html += '<button class="btn-del" onclick="removeBatchVar(' + idx + ')">×</button>';
        html += '</div>';
    });
    container.innerHTML = html;
}

// 4. 执行生成
function runBatchGenerator() {
    // 校验
    if (!batchState.csvData || batchState.csvData.length === 0) {
        alert("请先加载 CSV 数据！"); return;
    }
    if (batchState.vars.length === 0) {
        alert("请至少绑定一个变量！"); return;
    }
    
    // 构建传递给后端的参数对象
    var payload = {
        vars: batchState.vars,
        data: batchState.csvData,
        headers: batchState.csvHeaders, // 传递表头给后端
        config: {
            imgBasePath: batchState.imgPath || "", // 兼容旧逻辑
            savePsd: document.getElementById('batch-save-psd').checked,
            format: document.getElementById('batch-format').value,
            customPath: "", // 默认输出到文档同级
            folderName: "Output_" + formatDate()
        }
    };
    
    // 序列化并转义
    var jsonStr = JSON.stringify(payload).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    
    // 调用后端
    csInterface.evalScript('Run_Batch_Generator("' + jsonStr + '")', function(res) {
        if (res === "done") {
            alert("✅ 批量生成完成！");
        }
    });
}