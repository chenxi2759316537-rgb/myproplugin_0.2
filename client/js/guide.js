// --- 参考线逻辑 ---

function runGuideMargin(){
    var ids=["g_top","g_bottom","g_left","g_right"];
    var vals=[]; var hasVal=false;
    for(var c=0;c<ids.length;c++){
        var el=document.getElementById(ids[c]);
        vals.push(el.value);
        if(el.value) hasVal=true;
    }
    if(hasVal){
        runScript("Run_Guide_CustomMargin('"+vals.join(",")+"')");
        for(var c=0;c<ids.length;c++) document.getElementById(ids[c]).value="";
    }
}

// 统一边距逻辑
function runGuideMarginAll() {
    var el = document.getElementById("g_all");
    var val = el.value;
    if(val) {
        runScript("Run_Guide_MarginAll('" + val + "')");
        el.value = "";
    }
}

function runGuideGrid(){
    var r=document.getElementById("g_rows");
    var c=document.getElementById("g_cols");
    if(r.value || c.value){
        runScript("Run_Guide_Grid('"+[r.value||0, c.value||0].join(",")+"')");
        r.value=""; c.value="";
    }
}