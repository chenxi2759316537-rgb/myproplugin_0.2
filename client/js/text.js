// --- 文字翻译逻辑 ---

function runTextTranslate() {
    csInterface.evalScript("Get_Selected_Layer_Text()", function(res) {
        if (res === "null" || !res) {
            alert("请先选中一个文字图层");
            return;
        }
        
        var originalText = res;
        // 简单判断：含中文则转英文，否则转中文
        var isCN = /[\u4e00-\u9fa5]/.test(originalText);
        var targetLang = isCN ? "en" : "zh-CN";
        
        // 使用 Google 免费接口
        var url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=" + targetLang + "&dt=t&q=" + encodeURIComponent(originalText);
        
        var xhr = new XMLHttpRequest();
        xhr.open("GET", url, true);
        xhr.onreadystatechange = function() {
            if (xhr.readyState == 4) {
                if (xhr.status == 200) {
                    try {
                        var json = JSON.parse(xhr.responseText);
                        var result = "";
                        if(json && json[0]) {
                            for(var i=0; i<json[0].length; i++) {
                                if(json[0][i][0]) result += json[0][i][0];
                            }
                        }
                        
                        if(result) {
                            // 写入回 PS
                            var safeStr = result.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\r");
                            csInterface.evalScript('Set_Selected_Layer_Text("' + safeStr + '")');
                        }
                    } catch(e) {
                        alert("翻译失败: " + e);
                    }
                } else {
                    alert("网络请求失败: " + xhr.status + "\n请检查网络连接");
                }
            }
        };
        xhr.send();
    });
}