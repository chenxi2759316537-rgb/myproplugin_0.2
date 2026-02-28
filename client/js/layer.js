// --- 图层管理逻辑 ---

function runLayerRenameFix() {
    var elPre = document.getElementById('lr_prefix');
    var elSuf = document.getElementById('lr_suffix');
    var pre = elPre.value; var suf = elSuf.value;
    if(!pre && !suf) return;
    var json = JSON.stringify({ prefix: pre, suffix: suf }).replace(/"/g, '\\"');
    runScript('Run_Layer_Rename_Fix("' + json + '")');
    elPre.value = ""; elSuf.value = "";
}

function runLayerRenameSeq() {
    var elBase = document.getElementById('lr_base');
    var base = elBase.value;
    if(!base) return;
    runScript('Run_Layer_Rename_Seq("' + base + '")');
    elBase.value = "";
}

function runLayerSelectName() {
    var name = document.getElementById('ls_name').value;
    if(!name) return;
    runScript('Run_Layer_SelectName("' + name + '")');
}