(function () {
  'use strict';

  var M = window.MOCK;
  /* 入场监测大屏地址：填入后「入场监测 URL」按钮直接打开（可带 ?session=场次编号）；留空则提示待配置 */
  var MONITOR_URL = 'https://37p1yvdoe7mxa9fuq2z.traesite.cn';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  /* datetime-local 只认「YYYY-MM-DDTHH:mm」，存储统一用「YYYY-MM-DD HH:mm」 */
  var dtVal = function (v) { return String(v == null ? '' : v).replace(' ', 'T'); };
  var dtOut = function (v) { return String(v == null ? '' : v).replace('T', ' '); };

  /* ================= 基础组件 ================= */

  var TONE = {
    '启用': 'ok', '在线': 'ok', '已发布': 'ok', '已编译': 'ok', '进行中': 'ok',
    '维护中': 'warn', '待开始': 'warn', '未开始': 'warn', '已结束': 'muted',
    '即将过期': 'warn', '待配置': 'warn', '待编译': 'warn',
    '离线': 'muted', '停用': 'muted', '已下线': 'muted',
    '待检': 'brand', '观众通道': 'brand', '演职人员通道': 'muted', '混合通道': 'warn',
    '通过': 'ok', '是': 'ok', '拒绝': 'danger', '双重身份': 'danger', '待选择': 'warn', '否': 'muted',
    '已处理': 'ok', '待处理': 'warn', '自有子系统': 'brand', '三方接入': 'warn',
    '开通': 'ok', '关闭': 'muted', '断网': 'danger', '未开通': 'warn',
    '已推送': 'ok', '待推送': 'warn', '部分失败': 'danger', '已检': 'ok', '未检': 'warn',
    '同步中': 'warn', '已同步': 'ok', '同步失败': 'danger', '售票': 'brand', '已退票': 'muted'
  };
  function pill(t) {
    return '<span class="pill pill-' + (TONE[t] || 'muted') + '">' + esc(t) + '</span>';
  }

  function pageHead(title, desc, actions) {
    return '<div class="page-head"><div><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>' +
      (actions ? '<div class="head-actions">' + actions + '</div>' : '') + '</div>';
  }

  function panel(inner, head) {
    return '<section class="panel">' + (head ? '<div class="panel-head">' + head + '</div>' : '') + inner + '</section>';
  }

  function toolbar(o) {
    o = o || {};
    var fs = (o.filters || []).map(function (f) {
      return '<select class="select" data-filter="' + f.col + '"><option value="">' + esc(f.label) + '</option>' +
        f.options.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('') + '</select>';
    }).join('');
    return '<div class="toolbar"><input id="q" class="input" placeholder="' + esc(o.placeholder || '搜索') + '">' +
      fs + '<div class="spacer"></div>' + (o.actions || '') + '</div>';
  }

  function table(cols, rows, opts) {
    opts = opts || {};
    var selHead = opts.sel ? '<th class="sel"><input type="checkbox" id="selAll"></th>' : '';
    var head = selHead + cols.map(function (c) { return '<th>' + esc(c.t) + '</th>'; }).join('');
    var body = rows.map(function (r) {
      var key = r.code || r.id || r.ver || r.tn || r.name;
      var selCell = opts.sel
        ? '<td class="sel"><input type="checkbox" class="rowSel" data-key="' + esc(key) + '"></td>'
        : '';
      var tds = cols.map(function (c) {
        return '<td>' + (c.r ? c.r(r) : esc(r[c.k])) + '</td>';
      }).join('');
      return '<tr data-key="' + esc(key) + '"' + (opts.click ? ' class="clickable"' : '') + '>' + selCell + tds + '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="data"><thead><tr>' + head +
      '</tr></thead><tbody id="' + (opts.bodyId || 'tbody') + '" class="js-tbody">' + body + '</tbody></table></div>';
  }

  function kv(pairs) {
    return '<div class="kv">' + pairs.map(function (p) {
      return '<div><span>' + esc(p[0]) + '</span><b class="' + (p[2] || '') + '">' + esc(p[1]) + '</b></div>';
    }).join('') + '</div>';
  }

  /* 校验条：约束常驻展示（info 蓝 / warn 黄 / error 红），不靠 toast 一闪而过 */
  function alertBar(msg, level) {
    return msg ? '<div class="alert alert-' + (level || 'warn') + '">' + msg + '</div>' : '';
  }

  function sect(tag, src, body, link) {
    return '<div class="sect"><div class="sect-head"><span class="sect-tag">' + esc(tag) + '</span>' +
      '<span class="sect-src">' + esc(src) + '</span>' +
      (link ? '<a class="link" href="' + link + '">去上级修改</a>' : '') +
      '</div><div class="sect-body">' + body + '</div></div>';
  }

  /* ================= 过滤 / 行点击 ================= */

  /* 取单元格文本时剔除按钮与 .no-filter 辅助文字，避免内联操作按钮、说明小字干扰筛选 */
  function cellText(td) {
    var c = td.cloneNode(true);
    $$('button, .no-filter', c).forEach(function (b) { b.remove(); });
    return c.textContent;
  }

  function applyFilters() {
    var q = $('#q');
    var v = q ? q.value.trim().toLowerCase() : '';
    var sels = $$('[data-filter]').map(function (s) { return { col: +s.dataset.filter, val: s.value }; });
    $$('.js-tbody tr').forEach(function (tr) {
      var tds = tr.children;
      var ok = !v || tr.textContent.toLowerCase().indexOf(v) >= 0;
      sels.forEach(function (s) {
        if (ok && s.val && tds[s.col] && cellText(tds[s.col]).indexOf(s.val) < 0) ok = false;
      });
      tr.hidden = !ok;
    });
  }

  function bindFilters() {
    var q = $('#q');
    if (q) q.addEventListener('input', applyFilters);
    $$('[data-filter]').forEach(function (s) { s.addEventListener('change', applyFilters); });
  }

  function bindRows(rows, onPick) {
    $$('.js-tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var key = tr.dataset.key;
        var row = rows.filter(function (r) {
          return String(r.code || r.id || r.ver || r.tn || r.name) === key;
        })[0];
        if (row) onPick(row);
      });
    });
  }

  /* ================= 抽屉 ================= */

  var drawerTimer;
  function openDrawer(title, sub, html) {
    clearTimeout(drawerTimer);
    $('#drawerTitle').textContent = title;
    $('#drawerSub').textContent = sub || '';
    $('#drawerBody').innerHTML = html;
    $('#mask').hidden = false;
    $('#drawer').hidden = false;
    requestAnimationFrame(function () {
      $('#mask').classList.add('show');
      $('#drawer').classList.add('show');
    });
  }
  function closeDrawer() {
    var mask = $('#mask'), dr = $('#drawer');
    if (mask.hidden) return;
    mask.classList.remove('show');
    dr.classList.remove('show');
    clearTimeout(drawerTimer);
    drawerTimer = setTimeout(function () { mask.hidden = true; dr.hidden = true; }, 180);
  }

  /* ================= 弹窗表单 ================= */

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1800);
  }

  function fieldHTML(f, data, locked) {
    data = data || {};
    locked = locked || [];
    var id = 'f_' + f.k;
    var isLocked = locked.indexOf(f.k) >= 0 || !!f.locked;
    var dis = isLocked ? ' disabled' : '';
    var val = data[f.k];
    var hasVal = data && (f.k in data);
    var ctl = '';
    if (f.t === 'text') {
      ctl = '<input class="input" id="' + id + '"' + dis + ' value="' + esc(val != null ? val : '') +
        '" placeholder="' + esc(f.ph || '请输入') + '">';
    } else if (f.t === 'textarea') {
      ctl = '<textarea class="input" id="' + id + '" rows="3" style="height:auto;padding:8px 10px"' + dis +
        ' placeholder="' + esc(f.ph || '请输入') + '">' + esc(val != null ? val : '') + '</textarea>';
    } else if (f.t === 'select') {
      ctl = '<select class="select" id="' + id + '"' + dis + '><option value="">请选择</option>' +
        f.opts.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    } else if (f.t === 'radio') {
      var opts = f.opts.slice();
      if (hasVal && val != null && val !== '' && opts.indexOf(val) < 0) opts.unshift(val);
      ctl = '<div class="seg' + (isLocked ? ' seg-locked' : '') + '">' + opts.map(function (o, i) {
        var checked = hasVal && val != null && val !== '' ? (o === val) : (i === 0);
        return '<label' + (checked ? ' class="on"' : '') + '><input type="radio" name="' + id + '"' +
          (checked ? ' checked' : '') + dis + ' value="' + esc(o) + '">' + esc(o) + '</label>';
      }).join('') + '</div>';
    } else if (f.t === 'checks') {
      var picked = hasVal ? (val || []) : [];
      ctl = '<div class="chks" id="' + id + '">' + f.opts.map(function (o) {
        return '<label><input type="checkbox"' + dis + (picked.indexOf(o) >= 0 ? ' checked' : '') +
          ' value="' + esc(o) + '">' + esc(o) + '</label>';
      }).join('') + '</div>';
    } else if (f.t === 'switch') {
      var on = !hasVal || !!val;
      ctl = '<button type="button" class="switch' + (on ? ' on' : '') + '" data-switch' + dis + '></button>';
    } else if (f.t === 'daterange') {
      var dr = (hasVal && val) || {};
      ctl = '<div class="date-range"><input class="input" type="date"' + dis + ' value="' + esc(dr.from || '') +
        '"><span class="sep">~</span><input class="input" type="date"' + dis + ' value="' + esc(dr.to || '') + '"></div>';
    } else if (f.t === 'datetimerange') {
      var dtr = (hasVal && val) || {};
      ctl = '<div class="date-range"><input class="input" type="datetime-local"' + dis + ' value="' + esc(dtVal(dtr.from)) +
        '"><span class="sep">~</span><input class="input" type="datetime-local"' + dis + ' value="' + esc(dtVal(dtr.to)) + '"></div>';
    } else if (f.t === 'upload') {
      ctl = '<div class="upload" data-upload><b>+</b>' + esc(f.ph || '点击上传') + '</div>';
    }
    var lockHint = isLocked ? '<div class="hint hint-lock">该字段已锁定，不可修改</div>' : '';
    return '<div class="form-row" data-field="' + esc(f.k) + '"><label class="' + (f.req ? 'req' : '') + '">' + esc(f.l) + '</label>' +
      '<div class="ctl">' + ctl + (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + lockHint + '</div></div>';
  }

  var modalAction = null;
  /* 入口表单编辑时待回填的设备编码（按编码前缀匹配，避免渠道切换后丢失选中） */
  var pendingDevSel = [];
  var formKey = null;
  function openForm(key, title, action, opts) {
    opts = opts || {};
    var f = FORMS[key];
    if (!f) { toast('原型演示：该表单未定义'); return; }
    formKey = key;
    modalAction = action || null;
    $('#modalTitle').textContent = title || f.title;
    $('#modalBody').innerHTML = '<div id="formErr"></div>' +
      (opts.note ? '<div class="inline-note" style="margin-bottom:12px">' + esc(opts.note) + '</div>' : '') +
      f.fields.map(function (fld) { return fieldHTML(fld, opts.data, opts.locked); }).join('');
    $('#modalMask').hidden = false;
    initFormDeps(key);
    var fb = $('#modalBody');
    if (fb) {
      fb.oninput = function () { validateForm(); };
      fb.onchange = function () { validateForm(); };
    }
    validateForm();
  }
  /* 通用表单实时校验：必填项为空直接红条常驻，填好后自动消失；保存时同样拦住 */
  function validateForm() {
    if (!formKey) return [];
    var f = FORMS[formKey];
    var box = $('#formErr');
    if (!f || !box) return [];
    var errs = [];
    f.fields.forEach(function (fld) {
      if (!fld.req) return;
      var el = $('#f_' + fld.k);
      if (!el) return;
      var v = (el.value || '').trim();
      if (!v) errs.push((fld.l || fld.k) + '不能为空');
    });
    box.innerHTML = errs.length ? alertBar('<b>校验未通过</b>　' + errs.join('；'), 'error') : '';
    return errs;
  }
  function closeModal() { $('#modalMask').hidden = true; $('#modalMask').classList.remove('wide'); modalAction = null; formKey = null; }

  function selectedKeys() {
    return $$('.rowSel').filter(function (c) { return c.checked; })
      .map(function (c) { return c.dataset.key; });
  }

  /* ================= 策略关联判定 ================= */

  /* 策略被谁引用：只看对象的入口规则。策略不挂项目也不挂场次 */
  function strategyRefs(id) {
    var n = 0;
    M.objects.forEach(function (o) {
      (o.rules || []).forEach(function (r) { if (r.strategy === id) n++; });
    });
    return { rules: n, total: n };
  }
  function refsText(id) {
    var r = strategyRefs(id);
    if (r.total === 0) return '<span class="pill pill-muted">未关联</span>';
    return '<span class="pill pill-ok">被 ' + r.total + ' 条入口规则关联</span>';
  }

  /* 账号在策略里只存账号编码，展示时拼成「编码 姓名」；账号范围另存 accMode */
  function accOpt(code) {
    var a = M.checkAccounts.filter(function (x) { return x.account === code; })[0];
    return a ? a.account + ' ' + a.name : code + ' 未知账号';
  }
  function accNames(list) {
    return (list || []).map(function (c) {
      var a = M.checkAccounts.filter(function (x) { return x.account === c; })[0];
      return a ? a.name : c;
    });
  }
  /* 策略列表里的「可检账号」：全局策略按约定不限定账号，只看个性化策略 */
  function accCell(s) {
    if (s.scope === '全局') return '<span style="color:var(--muted)">不限（兜底不判账号）</span>';
    var n = (s.accounts || []).length;
    if (s.accMode !== '限定账号') return '<span class="pill pill-muted">不限账号</span>';
    return n
      ? '<span class="pill pill-ok" title="' + esc(accNames(s.accounts).join(' / ')) + '">限定 ' + n + ' 个账号</span>'
      : '<span class="pill pill-warn" title="限定了账号却一个都没勾：手机端谁都检不了，只能走入口设备">限定账号 · 0 个（手机不可检）</span>';
  }
  /* 反查：哪些事项的入口规则引用的策略里勾选了这个账号（只统计限定账号模式） */
  function accObjects(code) {
    var out = [];
    M.objects.forEach(function (o) {
      (o.rules || []).forEach(function (r) {
        if (!r.strategy) return;
        var st = M.strategies.filter(function (s) { return s.id === r.strategy; })[0];
        if (st && st.accMode === '限定账号' && (st.accounts || []).indexOf(code) >= 0 && out.indexOf(o.code) < 0) out.push(o.code);
      });
    });
    return out;
  }

  function editStrategy(id) {
    var s = M.strategies.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var title = s.scope === '全局' ? '编辑全局策略' : '编辑检票策略';
    var data = {};
    for (var k in s) data[k] = s[k];
    data.accounts = (s.accounts || []).map(accOpt);
    data.accMode = s.accMode || '不限账号';
    openForm('strategy', title, function () {
      var nm = $('#f_name');
      if (nm && nm.value.trim()) s.name = nm.value.trim();
      var bf = $('#f_before'), af = $('#f_after');
      if (bf && bf.value !== '') s.before = +bf.value;
      if (af && af.value !== '') s.after = +af.value;
      var lv = document.querySelector('input[name="f_level"]:checked');
      if (lv) s.level = lv.value;
      var ub = document.querySelector('input[name="f_unbound"]:checked');
      if (ub) s.unbound = ub.value;
      var hp = document.querySelector('input[name="f_hitPriority"]:checked');
      if (hp) s.hitPriority = hp.value;
      if (s.scope !== '全局') {
        var am = document.querySelector('input[name="f_accMode"]:checked');
        s.accMode = am ? am.value : '不限账号';
        s.accounts = s.accMode === '限定账号'
          ? $$('#f_accounts input:checked').map(function (i) { return i.value.split(' ')[0]; })
          : [];
      }
      s.updated = '刚刚';
      closeDrawer();
      toast('已保存策略 ' + s.id);
      route();
    }, { data: data, locked: s.scope === '全局' ? ['accMode', 'accounts'] : [] });
  }

  /* ================= 入口表单（回填 + 落库） ================= */
  function rv(name) { return (document.querySelector('input[name="' + name + '"]:checked') || {}).value; }
  function iv(id) { var e = $('#' + id); return e ? e.value : ''; }
  function collectEntranceForm() {
    var devices = $$('#f_devices input:checked').map(function (i) { return (i.value || '').split(' ')[0]; });
    return {
      name: iv('f_name').trim(),
      theater: iv('f_theater'), venue: iv('f_venue'), hall: iv('f_hall'),
      channelType: rv('f_channelType'), devices: devices,
      identityPriority: rv('f_channelType') === '混合通道' ? (rv('f_identityPriority') || '闸机提示选择') : '',
      zone: iv('f_zone').trim(), floor: iv('f_floor').trim(),
      rowPrefixMode: rv('f_rowPrefixMode') || '不限', rowPrefixValue: iv('f_rowPrefixValue').trim(),
      rowSuffixMode: rv('f_rowSuffixMode') || '不限', rowSuffixValue: iv('f_rowSuffixValue').trim(),
      parity: rv('f_parity') || '不限',
      status: rv('f_status') || '启用'
    };
  }
  function nextEntranceCode() {
    var n = M.entrances.reduce(function (m, e) {
      var x = parseInt(String(e.code).replace(/\D/g, ''), 10);
      return isNaN(x) ? m : Math.max(m, x);
    }, 0);
    return 'E' + String(n + 1).padStart(2, '0');
  }
  function editEntrance(code) {
    var en = M.entrances.filter(function (e) { return e.code === code; })[0];
    if (!en) return;
    pendingDevSel = (en.devices || []).slice();
    openForm('entrance', '编辑入口', function () {
      Object.assign(en, collectEntranceForm());
      toast('已保存入口 ' + en.code + (en.devices.length ? '' : '，但该通道类型下没有匹配设备'));
      closeDrawer(); route();
    }, { data: en });
  }
  function newEntrance() {
    pendingDevSel = [];
    openForm('entrance', '新增入口', function () {
      var d = collectEntranceForm();
      d.code = nextEntranceCode();
      M.entrances.push(d);
      toast('已新增入口 ' + d.code);
      route();
    }, { data: { rowPrefixMode: '不限', rowSuffixMode: '不限', parity: '不限', status: '启用' } });
  }

  /* ================= 普通过机表单（回填 + 落库） ================= */
  function dtPair(field) {
    var box = document.querySelector('[data-field="' + field + '"]');
    if (!box) return { from: '', to: '' };
    var ins = box.querySelectorAll('input');
    return { from: dtOut(ins[0] ? ins[0].value : ''), to: dtOut(ins[1] ? ins[1].value : '') };
  }
  function collectPassThroughForm() {
    var w = dtPair('valid');
    return {
      name: iv('f_name').trim(),
      target: iv('f_target'),
      checkType: rv('f_checkType') || '仅验证',
      credType: rv('f_credType') || '身份证',
      validFrom: w.from, validTo: w.to
    };
  }
  function nextPtCode() {
    var n = M.passThrough.reduce(function (m, p) {
      var x = parseInt(String(p.code).replace(/\D/g, ''), 10);
      return isNaN(x) ? m : Math.max(m, x);
    }, 0);
    return 'PT-' + String(n + 1).padStart(2, '0');
  }
  function editPassThrough(code) {
    var p = M.passThrough.filter(function (x) { return x.code === code; })[0];
    if (!p) return;
    var data = {};
    Object.keys(p).forEach(function (k) { data[k] = p[k]; });
    data.valid = { from: p.validFrom, to: p.validTo };
    openForm('passThrough', '编辑过机模式', function () {
      Object.assign(p, collectPassThroughForm());
      toast('已保存过机模式 ' + p.code);
      closeDrawer(); route();
    }, { data: data, locked: ['code'] });
  }
  function newPassThrough() {
    openForm('passThrough', '新增过机规则', function () {
      var d = collectPassThroughForm();
      d.code = nextPtCode();
      d.objects = '0';
      d.status = '启用';
      M.passThrough.push(d);
      toast('已新增过机模式 ' + d.code);
      route();
    }, { data: {} });
  }

  /* 批量处理：把所选场次的票数据标为已处理，并刷新接入时间 */
  function batchSync() {
    var keys = selectedKeys();
    if (!keys.length) { toast('请先勾选场次'); return; }
    var n = 0, t = 0;
    M.sessions.forEach(function (r) {
      if (keys.indexOf(r.code) < 0) return;
      n++;
      if (r.syncStatus !== '已处理') { r.syncStatus = '已处理'; t++; }
      r.syncTime = nowStr();
    });
    toast('已处理 ' + n + ' 个场次' + (t ? '，其中 ' + t + ' 个由待处理转为已处理' : '（均已处理）'));
    route();
  }

  /* ================= 表单定义（字段对齐截图） ================= */

  var DEV_OPTS = M.devices.map(function (d) { return d.code + ' ' + d.name; });

  /* 所有列表页统一以「操作人 / 操作时间」收尾 */
  var OP_COLS = [
    { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
    { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } }
  ];

  function levelNames(company) {
    var list = M.certLevels.filter(function (l) { return !company || l.company === company; })
      .map(function (l) { return l.name; });
    return list.filter(function (v, i) { return list.indexOf(v) === i; });
  }

  var FORMS = {
    device: {
      title: '新增检票设备',
      fields: [
        { k: 'mac', l: 'MAC 地址', t: 'text', req: 1, ph: '请输入 MAC 地址' },
        { k: 'code', l: '设备编号', t: 'text', req: 1, ph: '请输入设备编号' },
        { k: 'name', l: '终端名称', t: 'text', req: 1, ph: '请输入终端名称' },
        { k: 'type', l: '设备类型', t: 'radio', opts: ['三方闸机', 'PDA', '自有闸机'] },
        { k: 'theater', l: '所属剧院', t: 'select', req: 1, opts: M.theaters },
        { k: 'link', l: '连接类型', t: 'radio', req: 1,
          opts: ['仅验票', '仅演职人员', '验票+演职人员', '仅过机'],
          hint: '四值互斥，决定这台设备能验什么。仅过机不做凭证校验，只生成普通过机记录；选「验票+演职人员」才构成同时验票' },
        { k: 'mode', l: '过机模式', t: 'radio', opts: ['双向', '仅供入场', '仅供出场'] },
        { k: 'axle', l: '闸机控制', t: 'radio', opts: ['自动 / 人工', '常开'],
          hint: '自动 / 人工：验票通过后自动开闸，也可由值守人工放行；常开：闸机保持开启，只做记录不做开合控制' },
        { k: 'autoUpgrade', l: '自动升级', t: 'switch' },
        { k: 'firmware', l: '软件版本号', t: 'select', opts: M.firmware.map(function (f) { return f.ver; }) },
        { k: 'baidu', l: '百度授权码', t: 'text', ph: '选填' }
      ]
    },
    firmware: {
      title: '上传',
      fields: [
        { k: 'ver', l: '版本号', t: 'text', req: 1, ph: '如 2.4.0' },
        { k: 'type', l: '类型', t: 'radio', req: 1, opts: ['手机', 'PDA', '闸机'] },
        { k: 'pkg', l: '软件包', t: 'upload', req: 1,
          ph: '上传 .apk / .bin，不超过 200M',
          hint: '上传成功后自动生成下载链接，无需手工填写' },
        { k: 'note', l: '备注', t: 'textarea', ph: '0 / 10000' }
      ]
    },
    entrance: {
      title: '添加入口',
      fields: [
        { k: 'name', l: '入口名称', t: 'text', req: 1, ph: '请输入入口名称' },
        { k: 'theater', l: '所属剧院', t: 'select', req: 1, opts: M.theaters },
        { k: 'venue', l: '关联场馆', t: 'select', req: 1, opts: M.venues },
        { k: 'hall', l: '关联厅', t: 'select', req: 1, opts: M.halls },
        { k: 'channelType', l: '通道类型', t: 'radio', req: 1,
          opts: ['观众通道', '演职人员通道', '混合通道', '过机通道'],
          hint: '通道类型与设备连接类型一一对应：观众通道=仅验票、演职人员通道=仅演职人员、混合通道=验票+演职人员、过机通道=仅过机。换了通道类型，不兼容的已选设备会被清空' },
        { k: 'identityPriority', l: '身份优先级', t: 'radio', opts: ['人员库优先', '实名票优先', '闸机提示选择'],
          hint: '仅混合通道需要：同一证件既在人员库、又有实名票时按此裁决。其余通道由通道类型直接裁定，不适用' },
        { k: 'devices', l: '关联设备', t: 'checks', opts: DEV_OPTS,
          hint: '只看得到与本通道类型匹配的设备：观众通道只能选「仅验票」，演职人员通道只能选「仅演职人员」，混合通道只能选「验票+演职人员」，过机通道只能选「仅过机」（不校验凭证，只生成普通过机记录）' },
        { k: 'zone', l: '分区', t: 'text', ph: '如 A 区',
          hint: '空间规则只在入口维护一次，对象不重复配置' },
        { k: 'floor', l: '楼层', t: 'text', ph: '如 1F' },
        { k: 'rowPrefixMode', l: '排号前缀', t: 'radio', opts: ['不限', '包含', '不包括'] },
        { k: 'rowPrefixValue', l: '前缀值', t: 'text', ph: '如 9',
          hint: '排号前缀为「包含 / 不包括」时填写' },
        { k: 'rowSuffixMode', l: '排号后缀', t: 'radio', opts: ['不限', '包含', '不包括'] },
        { k: 'rowSuffixValue', l: '后缀值', t: 'text', ph: '如 9',
          hint: '排号后缀为「包含 / 不包括」时填写' },
        { k: 'parity', l: '座位号奇偶', t: 'radio', opts: ['不限', '仅单号', '仅双号'] },
        { k: 'status', l: '状态', t: 'radio', opts: ['启用', '停用'] }
      ]
    },
    strategy: {
      title: '新增个性化策略',
      fields: [
        { k: 'name', l: '策略名称', t: 'text', req: 1 },
        { k: 'timeMode', l: '检票时间', t: 'radio', req: 1, opts: ['跟随演出时间', '自定义时间'],
          hint: '跟随演出时间：按本场开演时间前后偏移；自定义时间：直接指定起止时刻，适合联排、彩排等非标准场次' },
        { k: 'before', l: '检票开始前（分钟）', t: 'text', req: 1, ph: '如 120',
          hint: '演出开始前多少分钟开始检票' },
        { k: 'after', l: '检票开始后（分钟）', t: 'text', req: 1, ph: '如 30',
          hint: '演出开始后多少分钟停止检票' },
        { k: 'timeRange', l: '自定义时间', t: 'daterange', req: 1,
          hint: '起止时刻精确到分钟，覆盖演出前后的偏移设置' },
        { k: 'level', l: '校验强度', t: 'radio', req: 1,
          opts: ['仅验票码', '票 + 身份证', '票 + 身份证 + 人脸'],
          hint: '只描述验到哪一级。实名制票可直接校验票证一致；非实名制票需先绑定才校验得到证件' },
        { k: 'unbound', l: '未绑定处理', t: 'radio', opts: ['拒绝入场', '允许现场绑定'],
          hint: '票上没有证件号时的处理。允许现场绑定 = 先绑证件再按所选强度校验，等价于原来的「现场绑定后人证票一致」' },
        { k: 'hitPriority', l: '命中优先级', t: 'radio', req: 1,
          opts: ['最近开场优先', '最早开场优先', '闸机提示选择', '按场次编号顺序'],
          hint: '同一张凭证（票码 / 身份证）命中多个场次对象时，按此规则选定核销场次。随策略解析链生效，被入口规则引用后按入口下发' },
        { k: 'accMode', l: '账号范围', t: 'radio', req: 1, opts: ['不限账号', '限定账号'],
          hint: '不限账号：任何手机端账号都能检本策略管辖的场次。限定账号：只有下列勾选的账号能检，入口设备不受账号限制。与入口无关，同一场次各入口共用一份账号池' },
        { k: 'accounts', l: '可检账号', t: 'checks',
          opts: M.checkAccounts.filter(function (a) { return a.status === '启用'; }).map(function (a) { return a.account + ' ' + a.name; }),
          hint: '限定了账号却一个都不勾，等于手机端谁都检不了，只能走入口设备检票。勾选只是把账号固化成本列表，机构后续新增账号不会自动获得权限；规则没指定策略、回落全局兜底时一律不判账号' }
      ]
    },
    company: {
      title: '新增演职公司',
      fields: [
        { k: 'code', l: '公司编号', t: 'text', req: 1 },
        { k: 'name', l: '公司名称', t: 'text', req: 1 },
        { k: 'contact', l: '联系人', t: 'text', req: 1, ph: '请输入对接人姓名' },
        { k: 'phone', l: '联系方式', t: 'text', req: 1, ph: '请输入手机号' }
      ]
    },
    staff: {
      title: '添加演职人员',
      fields: [
        { k: 'identityType', l: '身份识别', t: 'radio', req: 1, opts: ['RFID', '身份证'],
          hint: '切到 RFID：RFID 必填、证件号码选填；切到身份证：证件号码必填、RFID 选填' },
        { k: 'rfid', l: 'RFID', t: 'text', ph: '长度 9 位，如 E004F6A0B' },
        { k: 'name', l: '姓名', t: 'text', req: 1 },
        { k: 'certType', l: '证件类型', t: 'select', opts: M.certTypeList },
        { k: 'certNo', l: '证件号码', t: 'text', ph: '请输入证件号码' },
        { k: 'company', l: '所属公司', t: 'select', req: 1, opts: M.staffCompanies.map(function (c) { return c.name; }) },
        { k: 'certLevel', l: '证件级别', t: 'select', req: 1, opts: levelNames(),
          hint: '选项随所属公司变化，级别在公司内维护' },
        { k: 'strength', l: '核验强度', t: 'radio', req: 1, opts: ['仅验证', '人证一致'],
          hint: '按上方的身份识别核验：仅验证只读凭证本身；人证一致要求凭证持有人与凭证一致' },
        { k: 'valid', l: '有效期', t: 'datetimerange', req: 1,
          hint: '精确到分钟。人员与场次没有关联，只能用绝对起止时刻，不能用「演出前 X 小时」' },
        { k: 'status', l: '状态', t: 'switch' },
        { k: 'photo', l: '照片', t: 'upload', ph: '建议尺寸 390×576 像素，不大于 3M，支持 jpg、png' }
      ]
    },
    source: {
      title: '新增接入机构',
      fields: [
        { k: 'code', l: '机构编号', t: 'text', req: 1, ph: '如 SRC-05' },
        { k: 'name', l: '机构名称', t: 'text', req: 1 },
        { k: 'type', l: '机构类型', t: 'radio', req: 1, opts: ['自有子系统', '三方接入'],
          hint: '自有子系统含票务系统、活动系统等；三方接入走对外接口或定时拉取' },
        { k: 'mode', l: '对接方式', t: 'radio', req: 1, opts: ['主动推送', '定时拉取'],
          hint: '只用被动接收或定时拉取：项目与场次必须由接入方自动进来，不提供人工手动同步' },
        { k: 'freq', l: '同步频率', t: 'text', ph: '如 实时 / 5 分钟',
          hint: '主动推送填「实时」，定时拉取填轮询间隔' }
      ]
    },
    certLevel: {
      title: '新增证件级别',
      fields: [
        { k: 'company', l: '演职公司名称', t: 'select', req: 1,
          opts: M.staffCompanies.map(function (c) { return c.name; }) },
        { k: 'name', l: '证件级别', t: 'text', req: 1, ph: '如 一级证件，最多 20 字' }
      ]
    },
    batchConfig: {
      title: '批量配置',
      fields: [
        { k: 'certLevel', l: '证件级别', t: 'select', opts: ['不修改'].concat(levelNames()),
          hint: '只改选择的项；选「不修改」保留原值' },
        { k: 'strength', l: '核验强度', t: 'select', opts: ['不修改', '仅验证', '人证一致'],
          hint: '按人员的身份识别核验；选「不修改」保留原值' },
        { k: 'valid', l: '有效期', t: 'datetimerange',
          hint: '留空表示不修改；填写则覆盖所选人员的原有有效期' }
      ]
    },
    vendorPush: {
      title: '推送三方闸机',
      fields: [
        { k: 'vendor', l: '三方闸机', t: 'radio', req: 1, opts: ['凯斯'],
          hint: '当前只接入了凯斯；后续厂商接入后在此选择' }
      ]
    },
    kaseSyncSet: {
      title: '自动同步设置',
      fields: [
        { k: 'interval', l: '同步间隔（分钟）', t: 'text', req: 1,
          hint: '同步失败后，间隔该分钟数再次自动同步' },
        { k: 'maxTimes', l: '最多同步次数', t: 'text', req: 1,
          hint: '包含首次同步；超过该次数仍失败，请进行【手动同步】操作' }
      ]
    },
    passThrough: {
      title: '新增过机规则',
      fields: [
        { k: 'code', l: '编号', t: 'text', req: 1 },
        { k: 'name', l: '名称', t: 'text', req: 1 },
        { k: 'target', l: '适用对象', t: 'text', req: 1, ph: '如 演职人员 / 舞美组 / 观众',
          hint: '文本描述这台过机口服务的对象，仅用于台账说明，不参与命中判定' },
        { k: 'credType', l: '受理凭证', t: 'radio', req: 1, opts: ['身份证', '票码', 'RFID', '其他证件', '无凭证'],
          hint: '这台过机口读什么。票码也能读，但普通过机只记录通行、不核销次数' },
        { k: 'checkType', l: '核验强度', t: 'radio', req: 1, opts: ['仅验证', '人证一致'],
          hint: '仅验证：只读凭证本身；人证一致：凭证持有人与凭证一致才放行。无凭证时不适用' },
        { k: 'valid', l: '有效期', t: 'datetimerange', req: 1,
          hint: '绝对起止时刻，不跟演出时间挂钩。只限制通行时间，不做核销' }
      ]
    }
  };

  /* ================= 对象检票设置 ================= */

  /* 对象检票设置：一个对象可绑多个入口，空间 / 身份 / 设备按每个入口分别解析。
     skipRel 为真时不出「关联」区块（合并页里上方表单已经展示关联） */
  /* 计次方式：自有设备与三方闸机两句话讲清，预览、弹窗共用 */
  function ruleMode(r) {
    if (r.count === false) return '自有设备和三方闸机都不计入次数';
    var v = r.vendorMode || '三方闸机不计入';
    if (v.indexOf('按厂商去重') >= 0) return '自有设备计入次数、三方闸机按厂商去重次数只记为1';
    if (v.indexOf('正常计入') >= 0) return '自有设备和三方闸机检票次数都正常计入';
    return '自有设备计入次数、三方闸机不计入';
  }

  function checkSections(obj, type, skipRel) {
    var ents = objEnts(obj).map(function (code) {
      return M.entrances.filter(function (x) { return x.code === code; })[0];
    }).filter(Boolean);

    var relRows = [['对象类型', type]];
    var isProj = type === '项目', isSess = type === '场次';
    var isStaff = type === '演职人员', isPass = type === '普通过机';
    relRows.push(['关联项目', (obj.project || '未关联') + (isProj || isSess ? '' : '（仅展示）')]);
    if (isSess) relRows.push(['关联场次', obj.session || '未关联']);
    if (isStaff || isPass) relRows.push(['关联场次', (obj.session || '未关联') + '（仅展示）']);
    if (isStaff) relRows.push(['关联人员', (obj.staffGroups || []).join(' / ') || '—']);
    if (isPass) relRows.push(['关联过机', obj.passThrough || '未关联']);
    var relSect = sect('关联', '来源：编辑检票事项 · 项目 / 场次对非票类事项只做归属展示；本页只读，关联请回对应详情页修改', kv(relRows));

    /* 项目 / 场次型：策略按「入口规则」逐条配置；演职人员 / 普通过机的放行依据在各自来源页 */
    var useRules = type === '项目' || type === '场次';
    var stratSect;
    if (useRules) {
      var rs = obj.rules || [];
      /* 可检账号随策略解析：规则没指定策略走全局兜底，按约定不判账号 */
      var accOf = function (x) {
        if (!x.strategy) return '<span style="color:#B54708">不限账号（全局兜底不判）</span>';
        var st = M.strategies.filter(function (s) { return s.id === x.strategy; })[0];
        if (!st || st.accMode !== '限定账号') return '不限账号';
        var n = (st.accounts || []).length;
        return n ? esc(accNames(st.accounts).join(' / '))
          : '<span style="color:#B54708">限定但 0 个勾选 → 手机端不可检，只能用入口设备</span>';
      };
      var body = rs.length
        ? '<div class="table-wrap"><table class="data"><thead><tr><th>入口</th><th>入口备注</th><th>策略</th>' +
          '<th>该入口可检总次数</th><th>计次方式</th><th>计入结算</th><th>可检票种</th><th>可检账号</th></tr></thead><tbody>' +
          rs.map(function (x) {
            return '<tr><td>' + esc(entName(x.entrance)) + '</td><td>' + esc(x.round) + '</td>' +
              '<td class="mono">' + esc(x.strategy || '未指定 · 回落全局') + '</td>' +
              '<td>' + esc(x.limit) + ' 次</td><td>' + esc(ruleMode(x)) + '</td>' +
              '<td>' + (x.settle ? '是' : '否') + '</td>' +
              '<td>' + (ruleTtMode(x) === '限定'
                ? (x.tickets && x.tickets.length ? esc(x.tickets.map(ttLabel).join(' / '))
                  : '<span style="color:#B54708">限定但 0 个勾选 → 该入口不检任何票种</span>')
                : '不限票种') + '</td>' +
              '<td>' + accOf(x) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
        : '<div class="inline-note">尚未配置入口规则。一个入口一条规则，策略可被多条规则复用。</div>';
      body += '<div class="inline-note" style="margin-top:10px">可通过票种与放行次数：' +
        esc(ttLimText(obj)) + '。名单为空即不限票种，全部票种按入口规则的可检总次数放行。</div>';
      stratSect = sect('策略 · 入口规则',
        '来源：入口规则在「配置入口规则」维护 · 策略本身不分项目 / 场次；可检账号跟着策略走，不在规则上单独配，所以同一场次各入口共用同一份账号池' +
        (type === '项目' ? ' · 项目级事项只在某场次没有自己的检票事项时生效' : ' · 本场次有检票事项时不再看项目级事项'),
        body);
    } else {
      stratSect = sect('策略', '该类型不适用入口规则',
        '<div class="inline-note">' +
        (type === '演职人员'
          ? '演职人员按人员档案的「有效期」放行，不做场次级时间窗校验。有效期与核验强度都在「演职人员列表」按人员维护，凭证由身份识别决定，明细的规则列由人员档案生成。'
          : '普通过机按「普通过机」页的有效期与核验方式放行，只记通行记录、不核销次数。') +
        '</div>',
        type === '演职人员' ? '#/staff' : '#/passThrough');
    }

    var spaceRows = [], idRows = [], devHtml = '', hasMix = false;

    ents.forEach(function (e) {
      var ch = e.channelType;
      spaceRows.push(['入口', (e.code ? e.code + ' ' : '') + e.name + '（' + ch + '）']);
      spaceRows.push(['空间规则', [
        e.zone, e.floor,
        e.rowPrefixMode && e.rowPrefixMode !== '不限' ? '排号前缀 ' + e.rowPrefixMode + ' ' + (e.rowPrefixValue || '') : '排号前缀不限',
        e.rowSuffixMode && e.rowSuffixMode !== '不限' ? '排号后缀 ' + e.rowSuffixMode + ' ' + (e.rowSuffixValue || '') : '排号后缀不限',
        '座位号 ' + (e.parity || '不限')
      ].join(' · ')]);

      var ip = e.identityPriority || '闸机提示选择';
      var cred = ch === '观众通道' ? '票码 / 身份证（实名制）'
        : ch === '演职人员通道' ? '身份证 / RFID（证件）'
          : ch === '过机通道' ? '不校验凭证，只生成普通过机记录'
            : '票码 + 证件，按身份优先级解析';
      idRows.push([e.name, ch + '：' + cred]);
      if (ch === '混合通道') {
        hasMix = true;
        idRows.push([e.name + ' · 冲突', ip === '闸机提示选择'
          ? '同时命中票与人员库时闸机提示选择，记录落「待选择」，事后可改判'
          : '按「' + ip + '」自动放行，另一身份不核销']);
      }

      var devList = (e.devices || []).map(function (code) {
        var dv = M.devices.filter(function (d) { return d.code === code; })[0];
        var bad = dv && CHANNEL_LINK[ch] && dv.link !== CHANNEL_LINK[ch];
        return '<div><span>' + esc(code) + ' · ' + esc(dv ? dv.link : '—') + '</span><b>' +
          pill(dv ? dv.status : '离线') + (bad ? ' <span style="color:#B54708">通道不匹配</span>' : '') + '</b></div>';
      }).join('');
      devHtml += '<div style="margin-bottom:10px">' +
        '<div class="inline-note" style="margin-bottom:6px">' + esc(e.name) + '</div>' +
        (devList ? '<div class="kv">' + devList + '</div>' : '<div class="inline-note">该入口未绑定任何设备</div>') +
        '</div>';
    });

    var entNames = ents.map(function (e) { return e.name; }).join(' / ') || '—';
    var emptyNote = '<div class="inline-note">尚未关联入口。没有入口就没有设备与通行点，请到「编辑检票事项 · 配置入口规则」添加。</div>';

    return '' +
      (skipRel ? '' : relSect) + stratSect +
      sect('空间', '来源：入口列表 · ' + entNames, ents.length ? kv(spaceRows) : emptyNote, '#/entrances') +
      sect('身份判定', '来源：入口 · 通道类型' + (hasMix ? ' + 身份优先级' : ''),
        ents.length ? kv(idRows.concat([
          ['与策略的关系', '身份在前、策略在后：入口先定这次刷证算票还是演职人员，只有票身份才进入策略的校验强度与命中判定'],
          ['计费口径', '按对象去重：同一场次可在多个入口通行，但一张票只核销 1 次，不按入口数量重复计次；演职人员 / 普通过机为 0']
        ])) : emptyNote, '#/entrances') +
      sect('设备', '来源：入口 ↔ 设备绑定', ents.length ? devHtml : emptyNote, '#/entrances');
  }

  /* 场次的关联对象与已检数都由下游聚合，场次本身不存这两个值 */
  function sessObjects(code) {
    return M.objects.filter(function (o) { return o.session === code; });
  }
  /* 票种由票务系统随场次推送：一个票种可覆盖多场（套票），场次不存票种数 */
  function ttSessions(tt) {
    return String(tt.session || '').split('/').map(function (s) {
      s = s.trim();
      if (!s) return '';
      return s.indexOf('SE-') === 0 ? s : 'SE-' + s;
    }).filter(Boolean);
  }
  function sessTicketTypes(code) {
    return M.ticketTypes.filter(function (t) { return ttSessions(t).indexOf(code) >= 0; });
  }
  /* 票内额度是「场次」口径：应等于票种实际覆盖的场次数，不符说明推送数据有问题 */
  function ttQuotaOk(t) { return ttSessions(t).length === t.quota; }
  function ttQuotaCell(t) {
    var ok = ttQuotaOk(t);
    return ok ? t.quota + ' 场'
      : '<span class="pill pill-warn" title="每票可验场次数量与实际覆盖场次数不一致">' + t.quota + ' 场（不符）</span>';
  }
  /* 票种覆盖的场次对象：场次名称、时间、项目都从场次表反查，票种本身不存这些 */
  function ttSessList(t) {
    return ttSessions(t).map(function (c) {
      return M.sessions.filter(function (s) { return s.code === c; })[0];
    }).filter(Boolean);
  }
  function ttProject(t) {
    var names = [];
    ttSessList(t).forEach(function (s) { if (names.indexOf(s.project) < 0) names.push(s.project); });
    return names.join(' / ') || '—';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function ttSessNames(t) {
    return ttSessList(t).map(function (s) { return s.code + ' · ' + s.name; }).join('<br>') || '—';
  }
  function ttSessTimes(t) {
    return ttSessList(t).map(function (s) {
      var d = sessStart(s);
      return d ? d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
        ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) : '—';
    }).join('<br>') || '—';
  }
  function sessChecked(code) {
    return M.checkDetails.filter(function (x) { return x.session === code && cdTimes(x) > 0; }).length;
  }
  /* 项目型事项可配的票种：本项目所有场次推送来的票种去重 */
  function projTicketTypes(project) {
    var codes = M.sessions.filter(function (s) { return s.project === project; })
      .map(function (s) { return s.code; });
    return M.ticketTypes.filter(function (t) {
      return ttSessions(t).some(function (c) { return codes.indexOf(c) >= 0; });
    });
  }
  /* 事项的票种限次：空 = 不限制票种，全部按入口规则次数放行 */
  function objTicketLimits(obj) { return (obj && obj.ticketLimits) || []; }
  /* 票种范围两档：不限票种 / 限定票种（限定则在名单里勾选，勾 0 个即该口径下谁都检不了） */
  function objTtMode(obj) { return (obj && obj.ticketMode) || '不限'; }
  function ruleTtMode(r) { return (r && r.ticketMode) || ((r && r.tickets && r.tickets.length) ? '限定' : '不限'); }
  function ttLabel(code) {
    var t = M.ticketTypes.filter(function (x) { return x.code === code; })[0];
    return t ? t.code + ' ' + t.name : code;
  }
  function ttLimText(obj) {
    if (objTtMode(obj) === '不限') return '不限票种';
    var ls = objTicketLimits(obj);
    if (!ls.length) return '限定票种但 0 个勾选（任何票种都检不了）';
    return ls.map(function (l) {
      var t = M.ticketTypes.filter(function (x) { return x.code === l.tt; })[0];
      return (t ? t.name : l.tt) + ' ' + l.times + ' 次';
    }).join(' / ');
  }

  /* 项目下的项目型对象：一套入口规则覆盖本项目全部场次 */
  function projObjects(name) {
    return M.objects.filter(function (o) { return o.type === '项目' && o.project === name; });
  }

  /* 项目的场次数 / 售票数 / 处理状态 / 状态全部派生：项目本身不存这些值 */
  function projSessions(name) {
    return M.sessions.filter(function (s) { return s.project === name; });
  }
  function projTickets(name) {
    return projSessions(name).reduce(function (a, s) { return a + (+s.tickets || 0); }, 0);
  }
  /* 处理状态按场次计数：3 / 4 = 已处理 3 场、共 4 场；全部处理完才算「已处理」 */
  function projSyncStats(name) {
    var ss = projSessions(name);
    var done = ss.filter(function (s) { return s.syncStatus === '已处理'; }).length;
    return { done: done, total: ss.length, all: ss.length > 0 && done === ss.length ? '已处理' : '未处理' };
  }
  /* 状态：按演出起止时间与今天比较算出来，不可手改；改起止时间即改状态 */
  function projStatus(p) {
    var d = new Date(), t = d.getFullYear() + '-' +
      ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    if (p.from && t < p.from) return '未开始';
    if (p.to && t > p.to) return '已结束';
    return '进行中';
  }

  /* ================= 列表页工厂 ================= */

  function listPage(cfg) {
    return {
      title: cfg.title,
      desc: cfg.desc,
      render: function () {
        return pageHead(cfg.title, cfg.desc, cfg.headActions) +
          panel(toolbar({ placeholder: cfg.placeholder, filters: cfg.filters || [], actions: cfg.toolbarActions || '' }) +
            table(cfg.opCols === false ? cfg.cols : cfg.cols.concat(OP_COLS),
              cfg.rows, { click: !!cfg.detail, sel: !!cfg.sel }) +
            '<div class="table-foot">共 ' + cfg.rows.length + ' 条 · 本地 Mock 数据</div>');
      },
      mount: function (qs) {
        bindFilters();
        if (cfg.sel) {
          var all = $('#selAll');
          if (all) {
            all.addEventListener('change', function () {
              $$('.rowSel').forEach(function (c) { c.checked = all.checked; });
            });
          }
          $$('.rowSel').forEach(function (c) {
            c.addEventListener('click', function (e) { e.stopPropagation(); });
          });
        }
        if (cfg.query) cfg.query(qs || '');
        if (cfg.detail) {
          bindRows(cfg.rows, function (r) {
            var d = cfg.detail(r);
            openDrawer(d.title, d.sub, d.html);
          });
        }
      }
    };
  }

  function entranceOf(code) {
    var e = M.entrances.filter(function (x) { return x.devices.indexOf(code) >= 0; })[0];
    return e ? e.name : '—';
  }

  /* 对象的生效入口存编号数组，兼容历史上存单个字符串的情况 */
  function entArr(v) {
    if (Array.isArray(v)) return v;
    return v ? [v] : [];
  }
  function entOf(code) {
    return M.entrances.filter(function (x) { return x.code === code; })[0] || null;
  }
  function entName(code) {
    var e = entOf(code);
    return e ? e.name : code;
  }

  /* 对象的生效入口：场次型由入口规则聚合，其他类型用存的 entrance 数组 */
  function objEnts(o) {
    if (o && o.rules && o.rules.length) {
      var out = [];
      o.rules.forEach(function (r) { if (r.entrance && out.indexOf(r.entrance) < 0) out.push(r.entrance); });
      return out;
    }
    return entArr(o ? o.entrance : null);
  }

  /* 入口是否被对象引用 —— 被引用则入口不可删除 */
  function entranceInUse(code) {
    return M.objects.filter(function (o) { return objEnts(o).indexOf(code) >= 0; }).length;
  }

  /* 过机模式被多少对象引用（对象.passThrough 存模式编号）—— 引用数由对象侧回算，模式本身不存 */
  function ptObjects(code) {
    return M.objects.filter(function (o) { return o.passThrough === code; }).length;
  }

  /* 同时验票是「连接类型」的派生值，不单独存字段：能同时验票和证，才可能并发服务多对象 */
  function multiOf(d) { return d.link === '验票+演职人员'; }

  /* 通道类型 → 可选设备：通道类型与设备连接类型一一对应，避免通道语义与设备能力错配 */
  var CHANNEL_LINK = {
    '观众通道': '仅验票',
    '演职人员通道': '仅演职人员',
    '混合通道': '验票+演职人员',
    '过机通道': '仅过机'
  };
  function deviceOptionsFor(channel) {
    var want = CHANNEL_LINK[channel];
    if (!want) return [];
    return M.devices.filter(function (d) { return d.link === want; })
      .map(function (d) { return d.code + ' ' + d.name + '（' + d.link + '）'; });
  }

  /* 入口已绑设备（展开为设备对象），历史数据里可能存在与通道类型不匹配的设备 */
  function entDevices(en) {
    return (en.devices || []).map(function (code) {
      return M.devices.filter(function (d) { return d.code === code; })[0];
    }).filter(Boolean);
  }
  function entLinkMismatch(en) {
    var want = CHANNEL_LINK[en.channelType];
    if (!want) return false;
    return entDevices(en).some(function (d) { return d.link !== want; });
  }

  function checksHTML(opts) {
    return opts.map(function (o) {
      return '<label><input type="checkbox" value="' + esc(o) + '">' + esc(o) + '</label>';
    }).join('');
  }

  /* 表单联动：入口的关联设备按通道类型过滤 */
  function initFormDeps(key) {
    if (key === 'object') {
      var sRow = document.querySelector('[data-field="session"]');
      function syncObj() {
        var t = (document.querySelector('input[name="f_type"]:checked') || {}).value;
        if (sRow) sRow.querySelector('label').classList.toggle('req', t === '场次');
      }
      $$('input[name="f_type"]').forEach(function (r) { r.addEventListener('change', syncObj); });
      syncObj();
      return;
    }
    if (key === 'staff') {
      var rfidRow = document.querySelector('[data-field="rfid"]');
      var certRow = document.querySelector('[data-field="certNo"]');
      function syncStaff() {
        var picked = document.querySelector('input[name="f_identityType"]:checked');
        var isRfid = picked && picked.value === 'RFID';
        if (rfidRow) rfidRow.querySelector('label').classList.toggle('req', isRfid);
        if (certRow) certRow.querySelector('label').classList.toggle('req', !isRfid);
        var sel = document.querySelector('#f_certType');
        if (sel && !isRfid) sel.value = '身份证';
      }
      $$('input[name="f_identityType"]').forEach(function (r) {
        r.addEventListener('change', syncStaff);
      });
      /* 证件级别随所属公司联动 */
      function syncLevels() {
        var c = document.querySelector('#f_company');
        var lv = document.querySelector('#f_certLevel');
        if (!c || !lv) return;
        var names = levelNames(c.value);
        lv.innerHTML = names.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('');
      }
      var comp = document.querySelector('#f_company');
      if (comp) comp.addEventListener('change', syncLevels);
      syncStaff();
      syncLevels();
      return;
    }
    if (key === 'strategy') {
      function syncTime() {
        var p = document.querySelector('input[name="f_timeMode"]:checked');
        var follow = !p || p.value === '跟随演出时间';
        ['before', 'after'].forEach(function (k) {
          var row = document.querySelector('[data-field="' + k + '"]');
          if (row) row.classList.toggle('hide', !follow);
        });
        var tr = document.querySelector('[data-field="timeRange"]');
        if (tr) tr.classList.toggle('hide', follow);
      }
      /* 仅验票码不涉及绑定，隐藏「未绑定处理」 */
      function syncUnbound() {
        var p = document.querySelector('input[name="f_level"]:checked');
        var needBind = !p || p.value !== '仅验票码';
        var row = document.querySelector('[data-field="unbound"]');
        if (row) row.classList.toggle('hide', !needBind);
      }
      /* 作用域决定需要选哪一级 */
      $$('input[name="f_timeMode"]').forEach(function (r) {
        r.addEventListener('change', syncTime);
      });
      $$('input[name="f_level"]').forEach(function (r) {
        r.addEventListener('change', syncUnbound);
      });
      /* 账号范围决定要不要显示账号多选；限定却零勾选时给出告警 */
      function syncAcc() {
        var p = document.querySelector('input[name="f_accMode"]:checked');
        var row = document.querySelector('[data-field="accounts"]');
        if (!row) return;
        var limited = !!p && p.value === '限定账号';
        row.classList.toggle('hide', !limited);
        var warn = row.querySelector('.js-acc-warn');
        var empty = limited && !row.querySelectorAll('#f_accounts input:checked').length;
        if (empty && !warn) {
          warn = document.createElement('div');
          warn.className = 'hint js-acc-warn';
          warn.style.color = 'var(--warn)';
          warn.textContent = '限定了账号但一个都没勾：手机端谁都检不了，只能走入口设备检票。';
          row.querySelector('.ctl').appendChild(warn);
        } else if (!empty && warn) {
          warn.remove();
        }
      }
      $$('input[name="f_accMode"]').forEach(function (r) { r.addEventListener('change', syncAcc); });
      var accBox = $('#f_accounts');
      if (accBox) accBox.addEventListener('change', syncAcc);
      syncTime();
      syncUnbound();
      syncAcc();
      return;
    }
    if (key === 'passThrough') {
      function syncPt() {
        var c = document.querySelector('input[name="f_credType"]:checked');
        var row = document.querySelector('[data-field="checkType"]');
        if (row) row.classList.toggle('hide', !!c && c.value === '无凭证');
      }
      $$('input[name="f_credType"]').forEach(function (r) { r.addEventListener('change', syncPt); });
      syncPt();
      return;
    }
    if (key !== 'entrance') return;
    var box = $('#f_devices');
    function applyDevSel() {
      $$('#f_devices input').forEach(function (cb) {
        var code = (cb.value || '').split(' ')[0];
        cb.checked = pendingDevSel.indexOf(code) >= 0;
      });
    }
    function sync() {
      var picked = document.querySelector('input[name="f_channelType"]:checked');
      var isMixed = picked && picked.value === '混合通道';
      if (box && picked) {
        var opts = deviceOptionsFor(picked.value);
        box.innerHTML = opts.length ? checksHTML(opts)
          : '<div class="inline-note">「' + esc(picked.value) + '」下暂无匹配设备，请先到设备列表新增「' +
            esc(CHANNEL_LINK[picked.value] || '') + '」设备</div>';
        applyDevSel();
      }
      /* 身份优先级只对混合通道有意义：其余通道由通道类型直接裁定 */
      var ipRow = document.querySelector('[data-field="identityPriority"]');
      if (ipRow) ipRow.classList.toggle('hide', !isMixed);
    }
    $$('input[name="f_channelType"]').forEach(function (r) {
      r.addEventListener('change', sync);
    });
    sync();
    /* 排号前缀 / 后缀为「不限」时隐藏对应值输入 */
    function syncRowVals() {
      var pm = (document.querySelector('input[name="f_rowPrefixMode"]:checked') || {}).value;
      var sm = (document.querySelector('input[name="f_rowSuffixMode"]:checked') || {}).value;
      var pr = document.querySelector('[data-field="rowPrefixValue"]');
      var sr = document.querySelector('[data-field="rowSuffixValue"]');
      if (pr) pr.classList.toggle('hide', pm === '不限');
      if (sr) sr.classList.toggle('hide', sm === '不限');
    }
    $$('input[name="f_rowPrefixMode"]').forEach(function (r) { r.addEventListener('change', syncRowVals); });
    $$('input[name="f_rowSuffixMode"]').forEach(function (r) { r.addEventListener('change', syncRowVals); });
    syncRowVals();
  }

  /* ================= 各页面 ================= */

  var PAGE = {};

  PAGE.devices = listPage({
    title: '设备列表',
    desc: '设备只挂入口，不直接挂对象。连接类型决定这台设备能验什么，通道类型决定刷证时解析哪种凭证。',
    rows: M.devices,
    opCols: false,
    placeholder: '搜索终端编号 / 终端名称 / 软件版本号',
    filters: [
      { label: '设备类型', col: 3, options: ['三方闸机', 'PDA', '自有闸机', '闸机'] },
      { label: '联网状态', col: 6, options: ['在线', '断网'] },
      { label: '状态', col: 10, options: ['开通', '未开通'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="device">新增检票设备</button>',
    cols: [
      { t: '设备编码', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '终端名称', k: 'name' },
      { t: '所属剧院', k: 'theater' },
      { t: '类型', k: 'type' },
      { t: '连接类型', k: 'link', r: function (r) { return esc(r.link); } },
      { t: '所属入口', k: 'entrance', r: function (r) { return esc(entranceOf(r.code)); } },
      { t: '联网状态', k: 'online', r: function (r) { return pill(r.online); } },
      { t: '软件版本号', k: 'firmware', r: function (r) { return '<span class="mono">' + esc(r.firmware) + '</span>'; } },
      { t: '自动升级', k: 'autoUpgrade', r: function (r) { return r.autoUpgrade ? '开' : '关'; } },
      { t: '同时验票', k: 'multi', r: function (r) { return pill(multiOf(r) ? '是' : '否'); } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } },
      { t: '操作人', k: 'op' },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime) + '</span>'; } }
    ],
    detail: function (r) {
      return {
        title: r.name,
        sub: r.code + ' · ' + r.type + ' · ' + r.vendor,
        html: kv([
          ['设备编号', r.code, 'mono'], ['MAC 地址', r.mac, 'mono'], ['所属剧院', r.theater],
          ['连接类型', r.link], ['同时验票', multiOf(r) ? '是（支持多对象并发）' : '否'],
          ['过机模式', r.mode], ['闸机控制', r.axle],
          ['软件版本号', r.firmware, 'mono'], ['自动升级', r.autoUpgrade ? '开' : '关'],
          ['联网状态', r.online], ['所属入口', entranceOf(r.code)], ['合作方', r.partner],
          ['百度授权码', r.baidu || '—', 'mono'],
          ['状态', r.status], ['操作人', r.op], ['操作时间', r.opTime]
        ]) +
        '<div class="inline-note" style="margin-top:14px">设备不直接关联对象。绑定关系在入口侧维护，入口再被对象引用。同时验票开启时，规则按刷证命中的对象取，不按设备取。</div>' +
        '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
        '<button class="btn btn-sm" data-act="toggleDev" data-key="' + esc(r.code) + '">' +
        (r.status === '开通' ? '关闭' : '开通') + '</button>' +
        '<button class="btn btn-sm" data-act="add" data-form="device">编辑</button>' +
        '<a class="btn btn-sm" href="#/entrances">编辑入口</a>' +
        (entranceOf(r.code) === '—'
          ? '<button class="btn btn-sm btn-danger" data-act="delDev" data-key="' + esc(r.code) + '">删除</button>'
          : '<span class="inline-note">已绑定入口「' + esc(entranceOf(r.code)) + '」，删除前请先到入口解绑</span>') +
        '</div>'
      };
    }
  });

  PAGE.firmware = listPage({
    title: '版本管理',
    desc: 'PDA、闸机与手机的软件包台账。版本挂设备类型，下载链接留档，便于现场回滚。',
    rows: M.firmware,
    opCols: false,
    placeholder: '请输入版本号',
    filters: [
      { label: '类型', col: 1, options: ['手机', 'PDA', '闸机'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="firmware">上传版本</button>',
    cols: [
      { t: '版本号', k: 'ver', r: function (r) { return '<span class="mono">' + esc(r.ver) + '</span>'; } },
      { t: '类型', k: 'type' },
      { t: '链接', k: 'link', r: function (r) {
        return '<span class="mono link-ellipsis" title="' + esc(r.link) + '">' + esc(r.link) + '</span>';
      } },
      { t: '备注', k: 'note' },
      { t: '操作人', k: 'op' },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime) + '</span>'; } }
    ],
    detail: function (r) {
      return {
        title: '版本 ' + r.ver,
        sub: r.type,
        html: kv([['版本号', r.ver, 'mono'], ['类型', r.type],
          ['链接', r.link, 'mono'], ['备注', r.note || '—'],
          ['操作人', r.op], ['操作时间', r.opTime]]) +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="add" data-form="firmware">修改</button>' +
          '<button class="btn btn-sm" data-act="delVer" data-key="' + esc(r.ver) + '">删除</button>' +
          '</div>'
      };
    }
  });

  PAGE.entrances = listPage({
    title: '入口列表',
    desc: '入口是「地点」，负责通道类型、空间规则与设备绑定。通道类型决定刷证时按票还是按证件解析。',
    rows: M.entrances,
    placeholder: '搜索入口名称 / 分区',
    filters: [
      { label: '通道类型', col: 5, options: ['观众通道', '演职人员通道', '混合通道', '过机通道'] },
      { label: '状态', col: 9, options: ['启用', '停用'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="entrance">新增入口</button>',
    cols: [
      { t: '入口编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '入口名称', k: 'name' },
      { t: '关联剧院', k: 'theater' },
      { t: '关联场馆', k: 'venue' },
      { t: '关联厅', k: 'hall' },
      { t: '通道类型', k: 'channelType', r: function (r) {
        return pill(r.channelType) + (r.channelType === '混合通道'
          ? '<div style="color:var(--muted);font-size:11px;margin-top:3px">身份优先级：' + esc(r.identityPriority || '闸机提示选择') + '</div>'
          : '');
      } },
      { t: '分区', k: 'zone' },
      { t: '关联设备', k: 'devices', r: function (r) {
        var ds = entDevices(r);
        var kinds = {};
        ds.forEach(function (d) { kinds[d.link] = (kinds[d.link] || 0) + 1; });
        var txt = Object.keys(kinds).map(function (k) { return k + ' ×' + kinds[k]; }).join(' · ');
        var bad = entLinkMismatch(r);
        return ds.length + ' 台' + (txt
          ? '<div style="color:' + (bad ? '#B54708' : 'var(--muted)') + ';font-size:11px;margin-top:3px">' + esc(txt) + (bad ? ' · 与通道类型不匹配' : '') + '</div>'
          : '');
      } },
      { t: '空间规则摘要', k: 'summary', r: function (r) {
        return esc([r.zone, r.floor, r.rowPrefixMode === '不限' ? '排号不限' : '排号' + r.rowPrefixMode + r.rowPrefixValue, r.parity].join(' · '));
      } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(r.status) + '<button class="btn btn-sm" data-act="toggleEntrance" data-key="' + esc(r.code) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
      } }
    ],
    detail: function (r) {
      return {
        title: r.name,
        sub: r.code + ' · ' + r.venue + ' / ' + r.hall,
        html: sect('基本信息', '入口是地点，只维护空间与设备',
          kv([['入口名称', r.name], ['关联剧院', r.theater], ['关联场馆', r.venue], ['关联厅', r.hall],
              ['通道类型', r.channelType],
              ['身份优先级', r.channelType === '混合通道' ? (r.identityPriority || '闸机提示选择') : '不适用（由通道类型裁定）'],
              ['关联设备', r.devices.length + ' 台'], ['状态', r.status]])) +
          sect('关联设备', '设备只挂入口；通道类型决定可选设备',
            (entDevices(r).length
              ? kv(entDevices(r).map(function (d) { return [d.code + ' ' + d.name, d.link + ' · ' + d.status]; }))
              : '<div class="inline-note">该入口尚未绑定设备，没有设备就没有通行点</div>') +
            (entLinkMismatch(r)
              ? '<div class="inline-note" style="margin-top:10px;color:#B54708">有设备的连接类型与本入口的通道类型不匹配：' +
                esc(r.channelType) + ' 只应绑定「' + esc(CHANNEL_LINK[r.channelType] || '') + '」设备，建议改选设备或调整通道类型。</div>'
              : ''), '#/devices') +
          sect('空间规则', '只在入口维护，不在对象上重复配置',
            kv([['分区', r.zone], ['楼层', r.floor],
                ['排号前缀', r.rowPrefixMode + (r.rowPrefixValue ? ' ' + r.rowPrefixValue : '')],
                ['排号后缀', r.rowSuffixMode + (r.rowSuffixValue ? ' ' + r.rowSuffixValue : '')],
                ['座位号', r.parity]])) +
          (r.channelType === '混合通道'
            ? '<div class="inline-note" style="margin-top:12px">混合通道：同一台设备可能同时服务场次型与演职人员型对象。刷证时先按本入口的「身份优先级：' + esc(r.identityPriority || '闸机提示选择') + '」定身份，再按策略的命中优先级定对象；记录会标记 identityType 以便改判。</div>'
            : '') +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="toggleEntrance" data-key="' + esc(r.code) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<button class="btn btn-sm" data-act="editEntrance" data-key="' + esc(r.code) + '">编辑入口</button>' +
          '<button class="btn btn-sm btn-danger" data-act="delEnt" data-key="' + esc(r.code) + '">删除入口</button></div>'
      };
    }
  });

  /* 检票账号：手机端登录账号，权限不挂在账号上，而在策略的可检账号里 */
  PAGE.accounts = listPage({
    title: '检票账号列表',
    desc: '手机端检票账号与登录人，也是通过记录里的操作人。账号自身的「启用 / 停用」在本页切换：停用后不能登录检票端，但历史记录与权限配置不受影响。账号不带场次权限：能不能检某场，只看该场入口规则引用的策略——「不限账号」任何账号都能检，「限定账号」只有勾选的账号能检，限定了却一个都没勾则手机端谁都检不了、只能走入口设备；这部分仍在「策略列表 → 编辑策略 → 账号范围」配。',
    rows: M.checkAccounts,
    placeholder: '搜索账号 / 姓名',
    filters: [{ label: '状态', col: 5, options: ['启用', '停用'] }],
    cols: [
      { t: '账号', k: 'account', r: function (r) { return '<span class="mono">' + esc(r.account) + '</span>'; } },
      { t: '姓名', k: 'name' },
      { t: '所属机构', k: 'theater' },
      { t: '可登录端', k: 'client' },
      { t: '可检事项', k: 'scope', r: function (r) {
        var objs = accObjects(r.account);
        return objs.length ? esc(objs.join(' / ')) : '<span style="color:var(--muted)">未限定（可检全部）</span>';
      } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(r.status) + '<button class="btn btn-sm" data-act="toggleAccount" data-key="' + esc(r.account) +
          '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
      } }
    ],
    detail: function (r) {
      var objs = accObjects(r.account);
      return {
        title: r.name,
        sub: r.account + ' · ' + r.theater,
        html: kv([['账号', r.account], ['姓名', r.name], ['所属机构', r.theater],
          ['可登录端', r.client], ['状态', r.status],
          ['可检事项', objs.length ? objs.join(' / ') : '未限定（除被别的策略限定的场次外都可检）']]) +
          '<div class="inline-note" style="margin-top:14px">账号的启用 / 停用只管能不能登录检票端；「能检哪些场次」不在账号上，去「策略列表 → 编辑策略 → 账号范围」配置：选「限定账号」再勾人，场次型事项的规则引用该策略就是场次维度，项目级事项引用就是项目维度；规则没指定策略、回落全局兜底时不判账号。</div>' +
          '<button class="btn btn-sm" data-act="toggleAccount" data-key="' + esc(r.account) + '" style="margin-top:12px">' +
          (r.status === '启用' ? '停用该账号' : '启用该账号') + '</button>'
      };
    }
  });

  PAGE.strategies = {
    title: '策略列表',
    desc: '策略只有两类：全局策略全站唯一，是所有没指定策略的事项、入口的兜底；个性化策略是纯模板，不带项目 / 场次作用域，只在「编辑检票事项 → 配置入口规则」里被引用，用在哪、可检几次、计不计费全由事项决定。里面的「账号范围」分两档：不限账号 = 任何手机端账号都能检，限定账号 = 只有勾选的账号能检，限定了却一个都不勾等于手机端谁都检不了、只能走入口设备；回落全局兜底策略时不判账号。',
    render: function () {
      var idMono = function (r) { return '<span class="mono">' + esc(r.id) + '</span>'; };
      var opBtn = function (r) {
        var canDel = r.scope !== '全局' && strategyRefs(r.id).total === 0;
        var del = canDel
          ? '<button class="btn btn-sm btn-danger" data-act="delStrategy" data-id="' + esc(r.id) + '" style="margin-left:6px">删除</button>'
          : '';
        return '<button class="btn btn-sm" data-act="editStrategy" data-id="' + esc(r.id) + '">编辑</button>' + del;
      };
      var globals = M.strategies.filter(function (s) { return s.scope === '全局'; });
      var normals = M.strategies.filter(function (s) { return s.scope !== '全局'; });

      var gCols = [
        { t: '策略 ID', k: 'id', r: idMono },
        { t: '名称', k: 'name' },
        { t: '检票开始前', k: 'before', r: function (r) { return '开场前 ' + r.before + ' 分'; } },
        { t: '检票开始后', k: 'after', r: function (r) { return '开场后 ' + r.after + ' 分'; } },
        { t: '校验强度', k: 'level' },
        { t: '可检账号', k: 'accounts', r: function (r) { return accCell(r); } },
        { t: '命中优先级', k: 'hitPriority' },
        { t: '状态', k: 'status', r: function (r) {
          return pill(r.status) + '<button class="btn btn-sm" data-act="toggleStrategy" data-key="' + esc(r.id) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
        } }
      ].concat(OP_COLS).concat([{ t: '操作', k: 'op2', r: opBtn }]);

      var nCols = [
        { t: '策略 ID', k: 'id', r: idMono },
        { t: '名称', k: 'name' },
        { t: '引用情况', k: 'refs', r: function (r) { return refsText(r.id); } },
        { t: '检票开始前', k: 'before', r: function (r) { return '开场前 ' + r.before + ' 分'; } },
        { t: '检票开始后', k: 'after', r: function (r) { return '开场后 ' + r.after + ' 分'; } },
        { t: '校验强度', k: 'level' },
        { t: '可检账号', k: 'accounts', r: function (r) { return accCell(r); } },
        { t: '命中优先级', k: 'hitPriority' },
        { t: '状态', k: 'status', r: function (r) {
          return pill(r.status) + '<button class="btn btn-sm" data-act="toggleStrategy" data-key="' + esc(r.id) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
        } }
      ].concat(OP_COLS).concat([{ t: '操作', k: 'op2', r: opBtn }]);

      var globalPanel = panel(
        table(gCols, globals, { click: true, bodyId: 'tbGlobal' }) +
        '<div class="table-foot">全站唯一 · 自动兜底 · 不出现在任何入口规则的下拉里，也不可删除</div>',
        '<h2>全局策略</h2><span class="sect-src">系统唯一维护，对象或入口规则没指定策略时回落到这一条</span>');

      var normalPanel = panel(
        toolbar({ placeholder: '搜索策略名称 / ID',
          filters: [{ label: '校验强度', col: 5, options: ['仅验票码', '票 + 身份证', '票 + 身份证 + 人脸'] }] }) +
        table(nCols, normals, { click: true }) +
        '<div class="table-foot">共 ' + normals.length + ' 条 · 被入口规则引用的不可删除，解除引用后可删</div>',
        '<h2>个性化策略</h2><span class="sect-src">纯模板库，在「编辑检票事项 → 配置入口规则」里按入口引用，策略本身不绑项目也不绑场次</span>');

      return pageHead(this.title, this.desc,
        '<button class="btn btn-primary" data-act="add" data-form="strategy">新建策略</button>') +
        globalPanel + normalPanel;
    },
    mount: function () {
      bindFilters();
      bindRows(M.strategies, function (r) {
        openDrawer(r.name, r.id,
          kv([['类型', r.scope], ['检票开始前', r.before + ' 分钟'], ['检票开始后', r.after + ' 分钟'],
              ['是否默认', r.isDefault ? '是（未被指定时回落）' : '否'],
              ['引用情况', refsText(r.id).replace(/<[^>]+>/g, '')],
              ['校验强度', r.level], ['命中优先级', r.hitPriority],
              ['可检账号', r.scope === '全局' ? '不限账号（兜底不判账号）'
                : r.accMode !== '限定账号' ? '不限账号'
                  : ((r.accounts || []).length ? '限定 ' + r.accounts.length + ' 个：' + accNames(r.accounts).join(' / ')
                    : '限定账号但 0 个勾选（手机端不可检，只能用入口设备）')],
              ['未绑定处理', r.unbound], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">' + esc(r.note) + '</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="toggleStrategy" data-key="' + esc(r.id) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<button class="btn btn-sm" data-act="editStrategy" data-id="' + esc(r.id) + '">编辑</button></div>');
      });
    }
  };

  PAGE.objects = listPage({
    title: '事项列表',
    desc: '检票事项只有四种类型：项目 / 场次 / 演职人员 / 普通过机。新建时填名称、类型并选好关联，保存后自动进入「编辑检票事项」按入口配规则与策略。设置合成后编译成只读执行包。',
    rows: M.objects,
    placeholder: '搜索对象名称 / 编号',
    filters: [
      { label: '对象类型', col: 2, options: ['项目', '场次', '演职人员', '普通过机'] },
      { label: '状态', col: 9, options: ['已编译', '待编译'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="object">新建检票事项</button>',
    cols: [
      { t: '对象编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '名称', k: 'name' },
      { t: '类型', k: 'type' },
      { t: '关联项目', k: 'project', r: function (r) { return esc(r.project || '—'); } },
      { t: '关联场次', k: 'session', r: function (r) { return r.session ? '<span class="mono">' + esc(r.session) + '</span>' : '—'; } },
      { t: '关联人员', k: 'staff', r: function (r) { return r.staffGroups && r.staffGroups.length ? esc(r.staffGroups.join(' / ')) : '—'; } },
      { t: '关联过机', k: 'passThrough', r: function (r) { return r.passThrough ? '<span class="mono">' + esc(r.passThrough) + '</span>' : '—'; } },
      { t: '关联入口', k: 'entrance', r: function (r) {
        return esc(objEnts(r).map(entName).join(' / ') || '—');
      } },
      { t: '入口规则', k: 'rules', r: function (r) {
        var n = (r.rules || []).length;
        return n ? esc(n + ' 条') : '<span style="color:var(--muted)">未配置</span>';
      } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } }
    ],
    detail: function (r) {
      return {
        title: r.name,
        sub: r.code + ' · ' + r.type + ' · 最近编译 ' + r.updated,
        html: checkSections(r, r.type) +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<a class="btn btn-primary btn-sm" href="#/objectCheck?code=' + encodeURIComponent(r.code) + '">编辑检票事项</a>' +
          '<button class="btn btn-sm" data-act="compile">重新编译执行包</button></div>'
      };
    }
  });

  /* ================= 刷证模拟 ================= */

  /* 把场次名「12-20 19:30」还原成开演时间；年份取当前年，够原型演示用 */
  function sessStart(se) {
    var m = se ? /(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(se.name) : null;
    if (!m) return null;
    return new Date((new Date()).getFullYear(), +m[1] - 1, +m[2], +m[3], +m[4]);
  }
  function fmtDT(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  PAGE.simulate = {
    title: '刷证模拟',
    desc: '选一张票、一个入口、一个检票账号、一个时间，按 7 步走一遍：身份 → 事项 → 入口规则 → 策略 → 账号 → 时间窗 → 次数与结算。前四步仍按「事项 → 入口规则 → 策略」三层收敛；账号只在规则显式指定策略时校验，走全局兜底不判账号。原型只做判定，不写入通过记录。',
    render: function () {
      var tOpts = M.checkDetails.map(function (t) {
        return '<option value="' + esc(t.tn) + '"' + (t.tn === 'T-88030' ? ' selected' : '') + '>' +
          esc(t.tn + ' · ' + t.project + ' · ' + t.row + ' ' + t.seat) + '</option>';
      }).join('');
      var eOpts = M.entrances.map(function (e) {
        return '<option value="' + esc(e.code) + '">' + esc(e.code + ' · ' + e.name + '（' + e.channelType + '）') + '</option>';
      }).join('');
      var aOpts = M.checkAccounts.filter(function (a) { return a.status === '启用'; }).map(function (a) {
        return '<option value="' + esc(a.account) + '"' + (a.account === 'zhangqiang' ? ' selected' : '') + '>' +
          esc(a.name + '（' + a.account + '）') + '</option>';
      }).join('');
      return pageHead(this.title, this.desc, '<button class="btn btn-primary" id="simRun">模拟刷证</button>') +
        panel('<div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>凭证 / 票号</label><select class="select" id="simTicket">' + tOpts + '</select>' +
          '<span class="hint">取自检票过机明细的票面数据</span></div>' +
          '<div class="field"><label>入口</label><select class="select" id="simEnt">' + eOpts + '</select>' +
          '<span class="hint">入口的通道类型先决定这次刷证算票还是演职人员</span></div>' +
          '<div class="field"><label>检票账号</label><select class="select" id="simAcc">' + aOpts + '</select>' +
          '<span class="hint">手机端登录账号，第 5 步判它能不能检本场次</span></div>' +
          '<div class="field"><label>刷证时间</label><input class="input" type="datetime-local" id="simTime">' +
          '<span class="hint">用于判定策略里的检票时间窗</span></div>' +
          '</div></div>', '<h2>输入</h2><span class="sect-src">默认是一个可放行的样例</span>') +
        '<div id="simBody"></div>';
    },
    mount: function () {
      var timeEl = $('#simTime');
      function fillTime() {
        var t = M.checkDetails.filter(function (x) { return x.tn === $('#simTicket').value; })[0];
        var se = t ? M.sessions.filter(function (x) { return x.code === t.session; })[0] : null;
        var st = sessStart(se);
        timeEl.value = st ? dtVal(fmtDT(new Date(st.getTime() - 30 * 60000))) : dtVal(nowStr());
      }
      fillTime();
      $('#simTicket').addEventListener('change', fillTime);

      function step(no, title, text, tag, tone) {
        return '<div class="chain-step"><div class="chain-no">' + no + '</div><div class="chain-main">' +
          '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
          (tag ? '<span class="chain-tag ' + (tone || '') + '">' + esc(tag) + '</span>' : '') +
          '</div></div>';
      }

      $('#simRun').addEventListener('click', function () {
        var tn = $('#simTicket').value;
        var ec = $('#simEnt').value;
        var ticket = M.checkDetails.filter(function (x) { return x.tn === tn; })[0];
        var ent = M.entrances.filter(function (x) { return x.code === ec; })[0];
        var se = ticket ? M.sessions.filter(function (x) { return x.code === ticket.session; })[0] : null;
        var when = new Date(dtOut(timeEl.value));
        var steps = [], reject = '', resultNote = '';

        /* 1 身份 */
        var ch = ent.channelType;
        var isTicket = ch === '观众通道' || ch === '混合通道';
        steps.push(step(1, '身份判定', '入口「' + ent.name + '」是' + ch +
          (ch === '混合通道' ? '，身份优先级：' + (ent.identityPriority || '闸机提示选择') : '') +
          '；本次刷的是票码 ' + tn + '。',
          isTicket ? '身份 = 票，继续' : '该通道不验票 → 拒绝', isTicket ? 'ok' : 'bad'));
        if (!isTicket) reject = '入口「' + ent.name + '」是' + ch + '，不校验票码，这张票在这里没有通行资格';

        /* 2 事项 */
        var sessObj = M.objects.filter(function (o) { return o.type === '场次' && o.session === ticket.session; })[0];
        var projObj = M.objects.filter(function (o) { return o.type === '项目' && o.project === ticket.project; })[0];
        var hitObj = sessObj || projObj;
        steps.push(step(2, '事项匹配',
          '票归属 ' + ticket.project + ' / ' + ticket.session + '；' +
          (sessObj ? '本场次有场次型事项 ' + sessObj.code + '，场次型优先。'
            : projObj ? '本场次没有场次型事项，回落项目级事项 ' + projObj.code + '（覆盖本项目全部场次）。'
              : '本场次与所属项目都没有检票事项。'),
          hitObj ? '命中 ' + hitObj.code + (sessObj ? '（场次型）' : '（项目级兜底）') : '无事项 → 拒绝',
          hitObj ? 'ok' : 'bad'));
        if (!reject && !hitObj) reject = '该场次与所属项目都没有检票事项，没有放行依据';

        /* 3 入口规则：同一入口可多条，按票种名单命中（限定票种的优先，最后才是该入口的不限票种规则） */
        var cdPick = M.checkDetails.filter(function (x) { return x.tn === tn; })[0];
        var cands = hitObj ? (hitObj.rules || []).filter(function (r) { return r.entrance === ent.code; }) : [];
        var rule = null;
        if (cands.length) {
          rule = cands.filter(function (r) {
            return ruleTtMode(r) === '限定' && cdPick && (r.tickets || []).indexOf(cdPick.tt) >= 0;
          })[0] || cands.filter(function (r) { return ruleTtMode(r) === '不限'; })[0] || cands[0];
        }
        if (hitObj) {
          steps.push(step(3, '入口规则',
            '在 ' + hitObj.code + ' 里找入口 ' + ent.code + '（共 ' + cands.length + ' 条规则）：' +
            (rule ? '命中规则「' + (rule.round || '未填备注') + '」，可检 ' + rule.limit + ' 次，' +
              (rule.count ? '计入次数' : '不计次数') + ' / ' + (rule.settle ? '计入结算' : '不计结算') + '。'
              : '该事项没有为这个入口配置规则。'),
            rule ? '规则命中，继续' : '该入口无规则 → 拒绝', rule ? 'ok' : 'bad'));
          if (!reject && !rule) reject = '入口「' + ent.name + '」在 ' + hitObj.code + ' 里没有规则，这个入口不服务这张票';
        } else {
          steps.push(step(3, '入口规则', '没有事项，无从查入口规则。', '未执行', 'bad'));
        }

        /* 4 策略 */
        var def = M.strategies.filter(function (x) { return x.isDefault; })[0];
        var stg = rule ? (rule.strategy ? M.strategies.filter(function (x) { return x.id === rule.strategy; })[0] : def) : null;
        var srcLevel = rule && rule.strategy ? '入口规则' : '全局兜底';
        if (rule) {
          steps.push(step(4, '策略解析',
            rule.strategy ? '规则指定了 ' + rule.strategy + ' ' + stg.name + '，直接用。'
              : '规则没指定策略，回落全局策略 ' + stg.id + ' ' + stg.name + '。',
            '策略来源：' + srcLevel + '（检验窗口 ' + stg.before + ' / ' + stg.after + ' 分钟）', 'ok'));
        } else {
          steps.push(step(4, '策略解析', '没有命中的规则，策略参数无处可挂。', '未执行', 'bad'));
        }

        /* 5 账号 */
        var acc = $('#simAcc').value;
        var accObj = M.checkAccounts.filter(function (a) { return a.account === acc; })[0];
        var accFromStg = !!(rule && rule.strategy);
        var limited = accFromStg && stg.accMode === '限定账号';
        var pool = limited ? (stg.accounts || []) : [];
        var accOk = !limited || pool.indexOf(acc) >= 0;
        if (rule) {
          steps.push(step(5, '账号校验',
            '本次登录账号 ' + (accObj ? accObj.name : acc) + '（' + acc + '）；' +
            (!accFromStg
              ? '规则没指定策略，走全局兜底，按约定不判账号。'
              : !limited
                ? '规则引用的策略 ' + stg.id + ' 是「不限账号」，任何账号都能检。'
                : !pool.length
                  ? '规则引用的策略 ' + stg.id + ' 限定了账号却一个都没勾，手机端没有账号能检本场次，只能走入口设备。'
                  : '规则引用的策略 ' + stg.id + ' 限定 ' + pool.length + ' 个账号（' + accNames(pool).join(' / ') + '），' +
                    (accOk ? '该账号在名单内。' : '该账号不在名单内。')),
            accOk ? '账号可检，继续' : '该账号不可检本场次 → 拒绝', accOk ? 'ok' : 'bad'));
          if (!reject && !accOk) {
            reject = limited && !pool.length
              ? '策略限定了检票账号但一个都没勾，手机端无法检票，请改用入口设备'
              : '账号「' + (accObj ? accObj.name : acc) + '」不在本场次的可检账号名单里';
          }
        } else {
          steps.push(step(5, '账号校验', '没有命中的规则，账号无处校验。', '未执行', 'bad'));
        }

        /* 6 时间窗 */
        var st = sessStart(se);
        if (rule && st) {
          var from = new Date(st.getTime() - stg.before * 60000);
          var to = new Date(st.getTime() + stg.after * 60000);
          var inWin = when >= from && when <= to;
          steps.push(step(6, '时间窗校验',
            '开演 ' + fmtDT(st) + '，窗口 ' + fmtDT(from) + ' ~ ' + fmtDT(to) + '；本次刷证 ' + fmtDT(when) + '。',
            inWin ? '在窗口内，继续' : '不在窗口内 → 拒绝', inWin ? 'ok' : 'bad'));
          if (!reject && !inWin) reject = '刷证时间不在策略允许的检票窗口内（' + fmtDT(from) + ' ~ ' + fmtDT(to) + '）';
        } else {
          steps.push(step(6, '时间窗校验', '缺少规则或场次开演时间，跳过。', '未执行', 'bad'));
        }

        /* 7 次数：先看事项的票种名单 / 次数，再看入口规则次数，最后结算 */
        var passes = M.records.filter(function (r) {
          return r.cred === tn && r.result === '通过' && String(r.object || '').indexOf(hitObj ? hitObj.code : '@@') >= 0;
        }).length;
        var cdRow = M.checkDetails.filter(function (x) { return x.tn === tn; })[0];
        var lims7 = (hitObj && hitObj.ticketLimits) || [];
        var ttNote = '', ttBlock = '';
        if (cdRow && hitObj && objTtMode(hitObj) === '限定') {
          if (!lims7.length) {
            ttNote = '事项限定票种但一个都没勾 → 任何票种都检不了；';
            ttBlock = '事项限定了票种但一个都没勾，任何票种都检不了';
          } else {
            var hitL = lims7.filter(function (l) { return l.tt === cdRow.tt; })[0];
            if (!hitL) {
              ttNote = '票种 ' + cdRow.tt + ' 不在事项允许的票种名单内 → 拒绝；';
              ttBlock = '票种不在本事项允许通行的票种名单里';
            } else {
              ttNote = '票种 ' + cdRow.tt + ' 本场已放行 ' + passes + ' 次，事项配置 ' + hitL.times + ' 次/场；';
              if (passes >= hitL.times) ttBlock = '本场该票种已达事项配置的放行次数（' + hitL.times + ' 次）';
            }
          }
        } else if (cdRow) {
          ttNote = '事项不限票种；';
        }
        if (cdRow && rule && ruleTtMode(rule) === '限定') {
          var ruleTk = rule.tickets || [];
          if (!ruleTk.length) {
            ttNote += '该入口规则限定票种但未勾选任何票种 → 拒绝；';
            ttBlock = ttBlock || '该入口限定了票种但一个都没勾，任何票种都检不了';
          } else if (ruleTk.indexOf(cdRow.tt) < 0) {
            ttNote += '该入口规则只检 ' + ruleTk.map(ttLabel).join(' / ') + '，本票种不在其中 → 拒绝；';
            ttBlock = ttBlock || '票种不在该入口规则的可检票种内';
          }
        }
        if (rule) {
          var over = rule.count && passes >= rule.limit;
          steps.push(step(7, '次数与结算',
            ttNote + '这张票在 ' + hitObj.code + ' 上已有 ' + passes + ' 次通过记录，规则允许 ' + rule.limit + ' 次' +
            (rule.count ? '（计入次数）' : '（不计次数）') +
            (rule.count === false ? '；自有设备与三方闸机都不计入次数'
              : rule.vendorMode === '三方闸机按厂商去重只记1次' ? '；自有设备计入次数，三方闸机按厂商去重只算 1 次'
                : rule.vendorMode === '三方闸机检票次数正常计入' ? '；自有设备与三方闸机都正常计入'
                  : '；自有设备计入次数，三方闸机不计入') +
            '；结算口径：' + (rule.settle ? '本次计入结算' : '本次不计入结算') + '。',
            ttBlock ? '超出票种限次 → 拒绝' : (over ? '超出可检次数 → 拒绝' : (rule.settle ? '可放行，记录通行并计费' : '可放行，记录通行但不计费')),
            (ttBlock || over) ? 'bad' : 'ok'));
          if (!reject && ttBlock) reject = ttBlock;
          if (!reject && over) reject = '已有 ' + passes + ' 次通过，超过该入口规则允许的 ' + rule.limit + ' 次';
          if (!reject) resultNote = rule.settle ? '放行后写入一条通过记录，并计入结算' : '放行后写入一条通过记录，不计入结算';
        } else {
          steps.push(step(7, '次数与结算', '没有规则，无法计次结算。', '未执行', 'bad'));
        }

        var okAll = !reject;
        $('#simBody').innerHTML =
          panel('<div class="panel-body"><div class="chain">' + steps.join('') + '</div></div>',
            '<h2>解析过程</h2><span class="sect-src">逐层收敛，任一层拒绝即终止</span>') +
          panel('<div class="panel-body">' +
            '<div class="inline-note" style="border-color:' + (okAll ? '#BFE7D5' : '#F0C6C0') +
            ';background:' + (okAll ? 'var(--ok-soft)' : 'var(--danger-soft)') + ';color:' + (okAll ? 'var(--ok)' : 'var(--danger)') +
            ';font-weight:600">' + (okAll ? '结论：放行' : '结论：拒绝') + '</div>' +
            '<div style="margin-top:10px">' + kv([
              ['凭证', tn],
              ['入口', ent.code + ' ' + ent.name + '（' + ch + '）'],
              ['检票账号', (accObj ? accObj.name : acc) + '（' + acc + '）' + (accOk ? ' · 可检' : ' · 不可检')],
              ['命中事项', hitObj ? hitObj.code + '（' + hitObj.type + '）' : '—'],
              ['命中规则', rule ? rule.round + ' · ' + rule.limit + ' 次' : '—'],
              ['命中策略', stg ? stg.id + ' ' + stg.name : '—'],
              ['策略来源', rule ? srcLevel : '—'],
              ['已检次数', hitObj ? passes + ' 次' : '—'],
              ['结果说明', okAll ? (resultNote || '放行') : reject]
            ]) + '</div></div>',
            '<h2>结果</h2><span class="sect-src">' + esc(nowStr()) + ' · 演示判定，不落库</span>');
      });

      $('#simRun').click();
    }
  };

  /* ================= 数据报表 ================= */

  /* 通过记录的凭证号回查票面，拿到项目 / 场次 / 金额；演职与过机的凭证查不到票，按 0 元处理 */
  function recTicket(r) {
    return M.checkDetails.filter(function (x) { return x.tn === r.cred; })[0] || null;
  }
  function money(v) {
    return '¥' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function kpi(label, value, note) {
    return '<div class="kpi"><span>' + esc(label) + '</span><b>' + esc(value) + '</b>' +
      (note ? '<small>' + esc(note) + '</small>' : '') + '</div>';
  }

  PAGE.checkStats = {
    title: '检票统计',
    desc: '按场次与入口统计通过、拒绝、待选择。应检票数取接入的票数，已检去重到票——同一张票多次通行只算 1 人。',
    render: function () {
      var rows = M.sessions.map(function (s) {
        var recs = M.records.filter(function (r) { var t = recTicket(r); return t && t.session === s.code; });
        var seen = {}, rej = 0, pend = 0;
        recs.forEach(function (r) {
          if (r.result === '通过') seen[r.cred] = 1;
          else if (r.result === '拒绝') rej++;
          else pend++;
        });
        var done = Object.keys(seen).length;
        return {
          code: s.code, project: s.project, name: s.name, plan: s.tickets, done: done,
          rate: s.tickets ? (done / s.tickets * 100).toFixed(1) + '%' : '—',
          rej: rej, pend: pend
        };
      });
      var totPlan = rows.reduce(function (a, b) { return a + b.plan; }, 0);
      var totDone = rows.reduce(function (a, b) { return a + b.done; }, 0);
      var totRej = rows.reduce(function (a, b) { return a + b.rej; }, 0);
      var totPend = rows.reduce(function (a, b) { return a + b.pend; }, 0);

      /* 入口维度：把演职 / 过机的通行也算进来，看每个入口的负载 */
      var byEnt = {};
      M.records.forEach(function (r) {
        var k = r.entrance || '—';
        byEnt[k] = byEnt[k] || { entrance: k, pass: 0, rej: 0, pend: 0 };
        if (r.result === '通过') byEnt[k].pass++;
        else if (r.result === '拒绝') byEnt[k].rej++;
        else byEnt[k].pend++;
      });
      var entRows = Object.keys(byEnt).map(function (k) { return byEnt[k]; });

      return pageHead(this.title, this.desc,
        '<a class="btn" href="#/settleReport">去结算报表</a>') +
        '<div class="kpis">' +
        kpi('应检票数', String(totPlan), '接入票数合计') +
        kpi('已检票数', String(totDone), '按票去重') +
        kpi('检票率', totPlan ? (totDone / totPlan * 100).toFixed(1) + '%' : '—', '已检 / 应检') +
        kpi('拒绝次数', String(totRej), '校验不通过') +
        kpi('待选择', String(totPend), '混合通道身份冲突') +
        '</div>' +
        panel(toolbar({ placeholder: '搜索场次 / 项目', filters: [{ label: '项目', col: 1, options: ['新年音乐会', '天鹅湖', '儿童剧 · 小王子'] }] }) +
          table([
            { t: '场次编号', k: 'code' },
            { t: '项目', k: 'project' },
            { t: '场次', k: 'name' },
            { t: '应检', k: 'plan' },
            { t: '已检', k: 'done' },
            { t: '检票率', k: 'rate' },
            { t: '拒绝', k: 'rej' },
            { t: '待选择', k: 'pend' }
          ], rows),
          '<h2>按场次统计</h2><span class="sect-src">数据来自通过记录，随检票实时聚合</span>') +
        panel(table([
          { t: '入口', k: 'entrance' },
          { t: '通过', k: 'pass' },
          { t: '拒绝', k: 'rej' },
          { t: '待选择', k: 'pend' }
        ], entRows, { bodyId: 'tbody' }),
          '<h2>按入口统计</h2><span class="sect-src">含演职人员与普通过机通行</span>');
    },
    mount: function () { bindFilters(); }
  };

  PAGE.settleReport = {
    title: '结算报表',
    desc: '只统计计入结算的通行：一次入场一条结算单，按对象去重——同一张票复检、跨入口通行都不重复计费。演职人员与普通过机 0 元。',
    render: function () {
      var all = M.records.filter(function (r) { return r.settle && r.settle !== '—'; }).map(function (r) {
        var t = recTicket(r);
        return {
          settle: r.settle, time: r.time,
          project: t ? t.project : '—', session: t ? t.session : '—',
          entrance: r.entrance, cred: r.cred,
          amount: t ? Number(String(t.price).replace(/[^\d.]/g, '')) : 0,
          operator: r.operator || '—'
        };
      });
      var total = all.reduce(function (a, b) { return a + b.amount; }, 0);
      var sess = {};
      all.forEach(function (r) { sess[r.session] = 1; });
      var freePass = M.records.filter(function (r) { return !r.settle || r.settle === '—'; }).length;

      var rows = all.map(function (r) {
        return {
          settle: r.settle, time: r.time, project: r.project, session: r.session,
          entrance: r.entrance, cred: r.cred, amount: money(r.amount), operator: r.operator
        };
      });

      return pageHead(this.title, this.desc,
        '<a class="btn" href="#/checkStats">去检票统计</a>') +
        '<div class="kpis">' +
        kpi('结算单数', String(all.length), '一次入场一单') +
        kpi('结算金额', money(total), '按票面价') +
        kpi('涉及场次', String(Object.keys(sess).length), '有计费通行的场次') +
        kpi('未计费通行', String(freePass), '复检 / 演职 / 过机') +
        '</div>' +
        panel(toolbar({
          placeholder: '搜索结算单 / 凭证',
          filters: [
            { label: '项目', col: 2, options: ['新年音乐会', '天鹅湖'] },
            { label: '入口', col: 4, options: ['东入口', '西入口', '贵宾入口'] }
          ]
        }) + table([
          { t: '结算单号', k: 'settle', r: function (r) { return '<span class="mono">' + esc(r.settle) + '</span>'; } },
          { t: '结算时间', k: 'time' },
          { t: '项目', k: 'project' },
          { t: '场次', k: 'session' },
          { t: '入口', k: 'entrance' },
          { t: '凭证', k: 'cred' },
          { t: '金额', k: 'amount' },
          { t: '操作人', k: 'operator' }
        ], rows),
          '<h2>结算明细</h2><span class="sect-src">金额取票面价，复检不计费</span>');
    },
    mount: function () { bindFilters(); }
  };

  var objPickCode = '';

  /* 编辑检票事项：上方是事项信息（新建 / 修改都在这里），下方是该事项按入口生效的规则与只读信息 */
  var OE = { code: '', pre: null, lock: {} };
  PAGE.objectCheck = {
    title: '编辑检票事项',
    desc: '上面是检票事项的基本信息（名称、类型、关联项目 / 场次 / 人员 / 过机），下面是该事项按入口生效的策略与规则。命中顺序：场次型优先，本项目没有场次型事项时才用项目级兜底。',
    render: function () {
      var h = location.hash || '';
      var mc = /[?&]code=([^&]+)/.exec(h);
      var ms = /[?&]session=([^&]+)/.exec(h);
      var mp = /[?&]project=([^&]+)/.exec(h);
      var src = (/[?&]src=(project|session)/.exec(h) || [])[1] || '';
      var o = mc ? M.objects.filter(function (x) { return x.code === decodeURIComponent(mc[1]); })[0] : null;
      var isNew = !o;
      var pre = { name: '', type: '场次', project: '', session: '', staffGroups: [], passThrough: '', ticketLimits: [], ticketMode: '不限' };
      if (o) {
        pre = { name: o.name, type: o.type, project: o.project || '', session: o.session || '',
          staffGroups: (o.staffGroups || []).slice(), passThrough: o.passThrough || '',
          ticketLimits: (o.ticketLimits || []).slice(), ticketMode: objTtMode(o) };
      } else if (ms) {
        var se = M.sessions.filter(function (x) { return x.code === decodeURIComponent(ms[1]); })[0];
        if (se) {
          pre.type = '场次'; pre.project = se.project; pre.session = se.code;
          pre.name = se.project + ' ' + se.name;
        }
      } else if (mp) {
        var pj = M.projects.filter(function (x) { return x.name === decodeURIComponent(mp[1]); })[0];
        if (pj) { pre.type = '项目'; pre.project = pj.name; pre.name = pj.name + '（项目级）'; }
      }
      OE.code = isNew ? '' : o.code;
      OE.pre = pre;
      /* 从项目 / 场次详情进来时，类型与归属由来源固定；从事项列表进来可自由选 */
      OE.lock = {
        type: isNew ? (!!ms || !!mp) : true,
        project: isNew ? (!!ms || !!mp) : (src === 'project' || src === 'session'),
        session: isNew ? !!ms : (src === 'session')
      };
      var dis = function (b) { return b ? ' disabled' : ''; };
      var lockSrc = ms ? '场次 ' + pre.session : (mp ? '项目 ' + pre.project : '');

      var projOpts = '<option value="">未关联</option>' + M.projects.map(function (p) {
        return '<option value="' + esc(p.name) + '"' + (p.name === pre.project ? ' selected' : '') + '>' + esc(p.name) + '</option>';
      }).join('');
      var sessOpts = '<option value="">未关联</option>' + M.sessions.map(function (s) {
        return '<option value="' + esc(s.code) + '"' + (s.code === pre.session ? ' selected' : '') +
          '>' + esc(s.code + ' ' + s.project + ' ' + s.name) + '</option>';
      }).join('');
      var ptOpts = '<option value="">未关联</option>' + M.passThrough.map(function (p) {
        return '<option value="' + esc(p.code) + '"' + (p.code === pre.passThrough ? ' selected' : '') +
          '>' + esc(p.code + ' ' + p.name) + '</option>';
      }).join('');
      var staff = M.staffCompanies.map(function (c) {
        var on = pre.staffGroups.indexOf(c.name) >= 0;
        return '<label class="tt-chip' + (on ? ' on' : '') + '">' +
          '<input type="checkbox" data-oe-staff="' + esc(c.name) + '"' + (on ? ' checked' : '') + '>' +
          '<span class="tt-name">' + esc(c.name) + '</span></label>';
      }).join('');
      var typeSeg = ['项目', '场次', '演职人员', '普通过机'].map(function (t) {
        return '<label' + (t === pre.type ? ' class="on"' : '') + (OE.lock.type ? ' style="opacity:.55"' : '') +
          '><input type="radio" name="oe_type"' + (t === pre.type ? ' checked' : '') + dis(OE.lock.type) +
          ' value="' + esc(t) + '">' + esc(t) + '</label>';
      }).join('');

      var formHtml =
        (isNew ? '<div class="inline-note">新建检票事项：基本信息填完保存后，下方即可配置入口规则。' +
          (lockSrc ? '当前从' + esc(lockSrc) + '详情进入，事项类型与归属已固定，只需补名称与对应的人员 / 过机。' : '') + '</div>' : '') +
        '<div id="oeErr"></div>' +
        '<div class="form-grid oe-grid" style="margin-top:' + (isNew ? '12px' : '0') + '">' +
        '<div class="field"><label>事项类型</label><div class="seg seg-4">' + typeSeg + '</div>' +
        '<span class="hint">' + (OE.lock.type
          ? '事项类型由进入的页面固定为「' + esc(pre.type) + '」，不可修改'
          : '类型决定必填项：项目型必填项目；场次型必填项目 + 场次；演职人员必填人员；普通过机必填过机模式') + '</span></div>' +
        '<div class="field"><label>事项名称 <span class="req"></span></label>' +
        '<input class="input" id="oe_name" value="' + esc(pre.name) + '" placeholder="如 新年音乐会 12-20 19:30"></div>' +
        '<div class="field" data-oe="project"><label>关联项目 <span data-oe-req="project"></span></label>' +
        '<select class="select" id="oe_project"' + dis(OE.lock.project) + '>' + projOpts + '</select>' +
        '<span class="hint" data-oe-hint="project"></span></div>' +
        '<div class="field" data-oe="session"><label>关联场次 <span data-oe-req="session"></span></label>' +
        '<select class="select" id="oe_session"' + dis(OE.lock.session) + '>' + sessOpts + '</select>' +
        '<span class="hint" data-oe-hint="session"></span></div>' +
        '<div class="field" data-oe="ttsw"><label>票种口径</label>' +
        '<div style="display:flex;align-items:center;gap:8px;height:32px">' +
        '<button type="button" class="switch' + (pre.ticketMode === '限定' ? ' on' : '') + '" id="oe_tt_switch" aria-label="限定票种"></button>' +
        '<span style="font-size:12px">限定票种</span></div>' +
        '<span class="hint">关闭 = 不限票种</span></div>' +
        '<div class="field" data-oe="tt" style="grid-column:1/-1"><label>可通过票种与放行次数</label>' +
        '<div id="oe_tt_rows"></div>' +
        '<span class="hint">开启上方「限定票种」后可勾选票种，并给每个勾选的票种设本场放行次数（默认 1 次）；不勾的票种本场不能检。</span></div>' +
        '<div class="field" data-oe="pass"><label>关联过机模式 <span data-oe-req="pass"></span></label>' +
        '<select class="select" id="oe_pass">' + ptOpts + '</select>' +
        '<span class="hint">过机模式的凭证、核验口径与有效期决定放行</span></div>' +
        '<div class="field" data-oe="staff" style="grid-column:1/-1"><label>关联人员（公司 / 人员组） <span data-oe-req="staff"></span></label>' +
        '<div class="tt-pool staff-pool">' + staff + '</div>' +
        '<span class="hint" id="oe_staff_sum"></span>' +
        '<span class="hint">演职人员事项必须关联至少一个人员组，否则没有放行对象；凭证与核验强度按人员在「演职人员列表」维护</span></div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' +
        (isNew ? '<button class="btn" id="oeCancel">取消</button>' : '') +
        '<button class="btn btn-primary" id="oeSave">' + (isNew ? '创建检票事项' : '保存事项信息') + '</button></div>';

      /* 切换事项的下拉只用于原型演示，放在页头右侧并标注，不混进业务面板 */
      var picker = isNew ? '' :
        '<div style="display:flex;align-items:center;gap:6px">' +
        '<span class="topbar-meta">演示用途 · 非真实功能</span>' +
        '<select class="select" id="objPick" style="width:300px" title="演示用：切换查看其他检票事项">' +
        M.objects.map(function (x) {
          return '<option value="' + esc(x.code) + '"' + (x.code === o.code ? ' selected' : '') + '>' +
            esc(x.name) + '（' + esc(x.type) + '）</option>';
        }).join('') + '</select></div>';

      return pageHead(this.title, this.desc,
        picker +
        '<span id="objActs" style="display:contents">' + (!isNew
          ? '<button class="btn" data-act="editRules">配置入口规则</button>' : '') + '</span>' +
        (isNew ? '' : '<button class="btn btn-primary" data-act="compile">重新编译</button>')) +
        panel('<div class="panel-body">' + formHtml + '</div>',
          '<h2>事项信息</h2><span class="sect-src">' + (isNew ? '新建检票事项' : esc(o.code) + ' · 最近编译 ' + esc(o.updated)) + '</span>') +
        (isNew
          ? panel('<div class="panel-body"><div class="inline-note">先保存事项。保存后本页下方会出现该事项的入口规则、空间规则、身份判定与设备信息。</div></div>',
            '<h2>入口规则与入口信息</h2>')
          : panel('<div class="panel-body">' + checkSections(o, o.type, true) + '</div>',
            '<h2>入口规则与入口信息</h2>'));
    },
    mount: function () {
      var pre = OE.pre || { type: '场次', project: '', session: '' };
      if (OE.code) objPickCode = OE.code;
      function sync() {
        var picked = document.querySelector('input[name="oe_type"]:checked');
        var t = picked ? picked.value : pre.type;
        var needProj = t === '项目' || t === '场次';
        var needSess = t === '场次';
        var needStaff = t === '演职人员';
        var needPass = t === '普通过机';
        function show(k, visible, required) {
          var lock = OE.lock || {};
          var row = document.querySelector('[data-oe="' + k + '"]');
          if (row) row.classList.toggle('hide', !visible);
          var rq = document.querySelector('[data-oe-req="' + k + '"]');
          /* 星号由 .req::after 生成，这里只切类，避免和手写 * 叠成两个；锁定的字段不再标必填 */
          if (rq) rq.classList.toggle('req', !!required && !lock[k]);
          var hint = document.querySelector('[data-oe-hint="' + k + '"]');
          if (hint && k === 'project') {
            hint.textContent = lock.project ? '由进入的页面固定为「' + pre.project + '」，不可修改'
              : (needProj ? '必填。事项归属的项目' : '选填，仅展示归属');
          }
          if (hint && k === 'session') {
            hint.textContent = lock.session ? '由进入的页面固定为「' + pre.session + '」，不可修改'
              : (needSess ? '必填。一个场次只允许一个检票事项，二次检票在同一事项里加多条入口规则' : '选填，仅标注对应哪一场');
          }
        }
        show('project', true, needProj);
        show('session', t !== '项目', needSess);
        show('staff', needStaff, needStaff);
        show('pass', needPass, needPass);
        show('tt', needProj, false);
        show('ttsw', needProj, false);
        renderTt();
      }
      $$('input[name="oe_type"]').forEach(function (r) {
        r.addEventListener('change', function () {
          $$('input[name="oe_type"]').forEach(function (x) {
            x.closest('label').classList.toggle('on', x.checked);
          });
          sync();
        });
      });
      sync();

      var ttRows = (pre.ticketLimits || []).slice();
      function ttPool() {
        var t = (document.querySelector('input[name="oe_type"]:checked') || {}).value || pre.type;
        var sv = $('#oe_session') ? $('#oe_session').value : '';
        var pv = $('#oe_project') ? $('#oe_project').value : '';
        if (t === '场次') return sv ? sessTicketTypes(sv) : [];
        if (t === '项目') return pv ? projTicketTypes(pv) : [];
        return [];
      }
      function ttLimited() {
        var sw = $('#oe_tt_switch');
        return !!(sw && sw.classList.contains('on'));
      }
      /* 该票种可走的入口次数合计：入口规则配了票种名单时，只算包含它的规则 */
      function ttSumOf(code) {
        var ro = OE.code ? M.objects.filter(function (x) { return x.code === OE.code; })[0] : null;
        var s = 0;
        ((ro && ro.rules) || []).forEach(function (r) {
          if (ruleTtMode(r) === '限定' && (r.tickets || []).indexOf(code) < 0) return;
          s += (+r.limit || 0);
        });
        return s;
      }
      /* 次数校验单独渲一块：改次数时只刷这块，不重绘票种勾选，避免输入框丢焦点 */
      function ttWarn() {
        var w = $('#oe_tt_warn');
        if (!w) return;
        var chk = ttRows.filter(function (l) { return l.tt; }).map(function (l) {
          var s = ttSumOf(l.tt), v = (+l.times || 1);
          return { tt: ttLabel(l.tt), v: v, s: s, low: s > 0 && v < s };
        });
        if (!chk.length) {
          w.innerHTML = alertBar('<b>校验</b>　限定了票种但一个都没勾：本场任何票种都检不了；请至少勾一个票种，或改回不限票种。', 'error');
          return;
        }
        var lows = chk.filter(function (c) { return c.low; });
        w.innerHTML = alertBar(
          '<b>次数校验</b>　' + chk.map(function (c) { return c.tt + ' 配置 ' + c.v + ' 次 / 可走入口合计 ' + c.s + ' 次'; }).join('；') + '。' +
          (lows.length
            ? '低于合计的票种会在入口额度用完前先被票种上限截断：' + lows.map(function (c) { return c.tt; }).join('、') + '；若是有意收紧可忽略。'
            : '均不低于可走入口次数合计，票种上限不会提前截断入口额度。'),
          'warn');
      }
      /* 票种直接以勾选卡片列出：勾上即加一行并出现次数输入，省掉「添加票种 → 下拉选票种」两步 */
      function renderTt() {
        var box = $('#oe_tt_rows');
        if (!box) return;
        if (!ttRows) ttRows = [];
        if (!ttLimited()) {
          box.innerHTML = alertBar('<b>票种口径</b>　不限票种：本场所有票种都按入口规则的可检总次数放行，没有票种级的次数上限；需要给某些票种单独限次时切到「限定票种」。', 'info');
          return;
        }
        var pool = ttPool();
        var extra = ttRows.filter(function (l) {
          return l.tt && !pool.some(function (t) { return t.code === l.tt; });
        });
        var items = pool.map(function (t) { return { code: t.code, name: t.name, price: t.price }; })
          .concat(extra.map(function (l) { return { code: l.tt, name: ttLabel(l.tt) + '（已不在本场票种内）', price: '' }; }));
        if (!items.length) {
          box.innerHTML = alertBar('<b>票种口径</b>　当前场次 / 项目还没有推送票种：先在「票种列表」确认票种已同步，没有票种就无从限定。', 'warn');
          return;
        }
        box.innerHTML = '<div class="tt-pool">' + items.map(function (t) {
          var row = ttRows.filter(function (l) { return l.tt === t.code; })[0];
          return '<label class="tt-chip' + (row ? ' on' : '') + '">' +
            '<input type="checkbox" data-tt="' + esc(t.code) + '"' + (row ? ' checked' : '') + '>' +
            '<span class="tt-code">' + esc(t.code) + '</span>' +
            '<span class="tt-name">' + esc(t.name) + '</span>' +
            (t.price ? '<span class="tt-price">' + esc(t.price) + '</span>' : '') +
            (row ? '<span class="tt-times"><input class="input" type="number" min="1" max="9" data-tt-times="' + esc(t.code) +
              '" value="' + (row.times || 1) + '"> 次 / 场</span>' : '') +
            '</label>';
        }).join('') + '</div><div id="oe_tt_warn" style="margin-top:10px"></div>';
        ttWarn();
      }
      var ttBox = $('#oe_tt_rows');
      if (ttBox) {
        ttBox.addEventListener('change', function (e) {
          var cb = e.target.closest ? e.target.closest('[data-tt]') : null;
          if (!cb) return;
          var code = cb.dataset.tt;
          if (cb.checked) {
            if (!ttRows.some(function (l) { return l.tt === code; })) ttRows.push({ tt: code, times: 1 });
          } else {
            ttRows = ttRows.filter(function (l) { return l.tt !== code; });
          }
          renderTt();
        });
        ttBox.addEventListener('input', function (e) {
          var num = e.target.closest ? e.target.closest('[data-tt-times]') : null;
          if (!num) return;
          var row = ttRows.filter(function (l) { return l.tt === num.dataset.ttTimes; })[0];
          if (row) row.times = +num.value || 1;
          ttWarn();
        });
      }
      var ttSw = $('#oe_tt_switch');
      if (ttSw) ttSw.addEventListener('click', function () {
        ttSw.classList.toggle('on');
        renderTt();
        oeValidate();
      });
      ['oe_project', 'oe_session'].forEach(function (id) {
        var el = $('#' + id);
        if (el) el.addEventListener('change', function () { renderTt(); });
      });
      renderTt();

      /* 人员组勾选计数：名字长短不一，网格排布后仍要知道自己选了几家 */
      function updateStaffSum() {
        $$('[data-oe-staff]').forEach(function (c) {
          if (c.closest('label')) c.closest('label').classList.toggle('on', c.checked);
        });
        var picked = $$('[data-oe-staff]').filter(function (c) { return c.checked; });
        var sum = $('#oe_staff_sum');
        if (sum) {
          sum.textContent = '已选 ' + picked.length + ' 个人员组' +
            (picked.length ? '：' + picked.map(function (c) { return c.dataset.oeStaff; }).join(' / ') : '');
        }
      }
      $$('[data-oe-staff]').forEach(function (c) { c.addEventListener('change', updateStaffSum); });
      updateStaffSum();

      /* 事项表单实时校验：红条常驻，全部通过后自动清空（放行） */
      function oeValidate() {
        var box = $('#oeErr');
        if (!box) return [];
        var errs = [];
        var nm = ($('#oe_name').value || '').trim();
        var t = (document.querySelector('input[name="oe_type"]:checked') || {}).value || pre.type;
        var pv = $('#oe_project') ? $('#oe_project').value : '';
        var sv = $('#oe_session') ? $('#oe_session').value : '';
        var pt = $('#oe_pass') ? $('#oe_pass').value : '';
        var groups = $$('[data-oe-staff]').filter(function (c) { return c.checked; });
        if (!nm) errs.push('事项名称不能为空');
        if ((t === '项目' || t === '场次') && !pv) errs.push(t + '型事项必须关联项目');
        if (t === '场次' && !sv) errs.push('场次型事项必须关联场次');
        if (t === '演职人员' && !groups.length) errs.push('演职人员事项必须关联至少一个人员组');
        if (t === '普通过机' && !pt) errs.push('普通过机事项必须关联过机模式');
        if (t === '场次' || t === '项目') {
          var limited = ttLimited();
          if (limited) {
            if (!ttRows.length) errs.push('限定了票种但一个都没勾：本场任何票种都检不了');
            ttRows.forEach(function (l) {
              if (!l.tt) errs.push('有票种行还没选票种');
              else if (!(+l.times >= 1)) errs.push('票种「' + ttLabel(l.tt) + '」的放行次数需为 ≥1 的整数');
            });
          }
        }
        box.innerHTML = errs.length ? alertBar('<b>校验未通过</b>　' + errs.join('；'), 'error') : '';
        return errs;
      }
      var oeb = $('#oeErr');
      if (oeb && oeb.parentNode) {
        oeb.parentNode.oninput = function () { oeValidate(); };
        oeb.parentNode.onchange = function () { oeValidate(); };
      }
      oeValidate();

      var pk = $('#objPick');
      if (pk) {
        pk.addEventListener('change', function (e) {
          var keep = OE.lock.project ? (OE.lock.session ? '&src=session' : '&src=project') : '';
          location.hash = '#/objectCheck?code=' + encodeURIComponent(e.target.value) + keep;
          route();
        });
      }
      var cancel = $('#oeCancel');
      if (cancel) cancel.addEventListener('click', function () {
        location.hash = '#/objects'; route();
      });

      $('#oeSave').addEventListener('click', function () {
        var name = ($('#oe_name').value || '').trim();
        var t = (document.querySelector('input[name="oe_type"]:checked') || {}).value || '场次';
        var pv = $('#oe_project').value;
        var sv = $('#oe_session') ? $('#oe_session').value : '';
        var pt = $('#oe_pass') ? $('#oe_pass').value : '';
        var groups = $$('[data-oe-staff]').filter(function (c) { return c.checked; })
          .map(function (c) { return c.dataset.oeStaff; });
        /* 票种勾选即 ttRows，保存时直接落库，不再从下拉里二次收集 */
        var lims = ttRows.filter(function (l) { return l.tt; }).map(function (l) {
          return { tt: l.tt, times: +l.times || 1 };
        });
        var errs = oeValidate();
        if (errs.length) { toast(errs[0]); return; }

        var o = OE.code ? M.objects.filter(function (x) { return x.code === OE.code; })[0] : null;

        /* 一个场次 / 一个项目只允许一个检票事项：二次检票靠同一事项里配多条入口规则解决，
           不允许两个事项抢同一批票。命中已存在的事项时直接打开它 */
        var dup = (t === '场次' || t === '项目') ? M.objects.filter(function (x) {
          if (x.code === (o ? o.code : '')) return false;
          if (x.type !== t) return false;
          return t === '场次' ? x.session === sv : x.project === pv;
        })[0] : null;
        if (dup) {
          toast('该' + t + '已有检票事项 ' + dup.code + '，已为你打开；二次检票在同一事项里加多条入口规则');
          objPickCode = dup.code;
          location.hash = '#/objectCheck?code=' + encodeURIComponent(dup.code);
          route();
          return;
        }

        if (!o) {
          var seq = M.objects.length + 1;
          var used = M.objects.map(function (x) { return x.code; });
          while (used.indexOf('OBJ-' + String(seq).padStart(4, '0')) >= 0) seq++;
          o = { code: 'OBJ-' + String(seq).padStart(4, '0'), rules: [], entrance: [], status: '待编译', updated: '—' };
          M.objects.push(o);
        }
        o.name = name;
        o.type = t;
        o.project = pv;
        o.session = t === '项目' ? '' : sv;
        o.passThrough = t === '普通过机' ? pt : '';
        o.staffGroups = t === '演职人员' ? groups : [];
        /* 项目 / 场次的入口由入口规则聚合；演职 / 普通过机的通行入口在「配置入口规则」弹窗里维护 */
        var tkMode = ttLimited() ? '限定' : '不限';
        o.ticketMode = (t === '场次' || t === '项目') ? tkMode : '不限';
        o.ticketLimits = (t === '场次' || t === '项目') && tkMode === '限定' ? lims : [];
        o.status = '待编译';
        o.updated = nowStr();
        objPickCode = o.code;
        toast('已保存检票事项 ' + o.code);
        var keep = OE.lock.session ? '&src=session' : (OE.lock.project ? '&src=project' : '');
        location.hash = '#/objectCheck?code=' + encodeURIComponent(o.code) + keep;
        route();
      });
    }
  };

  PAGE.sources = listPage({
    title: '接入机构',
    desc: '项目与场次的来源。自有子系统（票务、活动）与三方接入在此统一登记，决定同步方式与频率；接入即全量同步，不分内容类型。',
    rows: M.sources,
    placeholder: '搜索机构名称',
    filters: [
      { label: '机构类型', col: 2, options: ['自有子系统', '三方接入'] },
      { label: '状态', col: 7, options: ['启用', '停用'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="source">新增接入机构</button>',
    cols: [
      { t: '机构编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '机构名称', k: 'name' },
      { t: '类型', k: 'type', r: function (r) { return pill(r.type); } },
      { t: '对接方式', k: 'mode' },
      { t: '同步频率', k: 'freq' },
      { t: '已接入', k: 'objects' },
      { t: '最近同步', k: 'lastSync', r: function (r) { return '<span class="mono">' + esc(r.lastSync) + '</span>'; } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(r.status) + '<button class="btn btn-sm" data-act="toggleSource" data-key="' + esc(r.code) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
      } }
    ],
    detail: function (r) {
      return {
        title: r.name,
        sub: r.code + ' · ' + r.type,
        html: kv([['对接方式', r.mode], ['同步频率', r.freq],
          ['已接入数据', r.objects], ['最近同步', r.lastSync], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">接入机构决定项目与场次的来源。接入即全量同步项目、场次、票种、票码，不区分内容类型。场次列表里的「接入机构 / 接入时间 / 处理状态」都来自这里。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px">' +
          '<button class="btn btn-sm" data-act="toggleSource" data-key="' + esc(r.code) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<button class="btn btn-sm" data-act="sync">立即同步</button></div>'
      };
    }
  });

  PAGE.projects = listPage({
    title: '项目列表',
    desc: '项目由接入机构自动进来：主动推送的实时落库，定时拉取的按频率自动拉取，不人工新增。项目只决定场次范围，不直接产生对象、也不挂策略。场次数、售票数、处理状态由其下场次聚合，处理状态显示为「已处理场次 / 总场次」（如 3 / 4）；状态由演出起止时间与今天比较算出来。策略在对象（含项目型对象）的入口规则上配。',
    rows: M.projects,
    placeholder: '搜索项目名称',
    /* 项目由接入机构自动进来，没有人工操作，所以不展示操作人 / 操作时间，只留接入时间 */
    opCols: false,
    filters: [
      { label: '接入机构', col: 5, options: ['保利票务系统', '活动系统', '猫眼票务'] },
      { label: '处理状态', col: 7, options: ['已处理', '未处理'] },
      { label: '状态', col: 8, options: ['未开始', '进行中', '已结束'] }
    ],
    cols: [
      { t: '项目编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '项目名称', k: 'name', r: function (r) {
        var demo = projObjects(r.name).length > 0;
        return esc(r.name) + (demo ? ' <span class="pill pill-brand" title="该项目已配示例检票事项，点开可看演示数据">演示</span>' : '');
      } },
      { t: '场次数', k: 'sessions', r: function (r) { return projSessions(r.name).length + ' 场'; } },
      { t: '开始日期', k: 'from' },
      { t: '结束日期', k: 'to' },
      { t: '接入机构', k: 'org' },
      { t: '接入时间', k: 'syncTime', r: function (r) { return '<span class="mono">' + esc(r.syncTime || '—') + '</span>'; } },
      { t: '处理状态', k: 'syncStatus', r: function (r) {
        var st = projSyncStats(r.name);
        /* 3 / 4 = 已处理 3 场 / 共 4 场；隐藏的「已处理 / 未处理」供筛选用，不占视觉 */
        return '<b class="mono" style="color:' + (st.all === '已处理' ? 'var(--ok)' : 'var(--warn)') + '">' +
          st.done + ' / ' + st.total + '</b>' +
          '<span style="display:none">' + st.all + '</span>' +
          '<div class="no-filter" style="color:var(--muted);font-size:11px;margin-top:3px">场次已处理 / 总场次</div>';
      } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(projStatus(r)) + '<div style="color:var(--muted);font-size:11px;margin-top:3px">按起止时间自动计算</div>';
      } }
    ],
    detail: function (r) {
      var ss = projSessions(r.name);
      var st = projSyncStats(r.name);
      var pObj = projObjects(r.name);
      /* 项目下全部场次已处理，才允许编辑检票事项、推送三方闸机 */
      var pAll = st.total > 0 && st.done === st.total;
      var pOff = pAll ? '' : ' is-disabled';
      var pTip = pAll ? '' : ' title="' + esc('项目下还有未处理场次，全部处理后才可操作') + '" onclick="return false"';
      var pDis = pAll ? '' : ' disabled';
      return {
        title: r.name, sub: r.code,
        html: kv([['项目编号', r.code, 'mono'], ['演出起止时间', r.from + ' ~ ' + r.to],
          ['场次数', ss.length + ' 场'], ['售票数', projTickets(r.name) + ' 张'],
          ['接入机构', r.org], ['接入时间', r.syncTime || '—', 'mono'],
          ['处理状态', st.done + ' / ' + st.total + '（场次已处理 / 总场次）'],
          ['状态', projStatus(r) + '（按演出起止时间自动计算）']]) +
          '<div class="inline-note" style="margin-top:10px">处理状态按场次计数：全部场次都已处理才算「已处理」，还剩场次「未处理」就整体算未处理。要改就去「场次列表」勾选后批量处理；名称、演出起止时间与状态都随接入数据自动更新，本地不可编辑。</div>' +
          (pAll ? '' : alertBar('<b>为什么上面两个按钮不可点</b>　项目下还有 ' + (st.total - st.done) + ' 个场次未处理，全部处理完才能编辑检票事项与推送三方闸机。', 'warn')) +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<a class="btn btn-sm" href="#/sessions?project=' + encodeURIComponent(r.name) + '">查看场次列表（' + ss.length + '）</a>' +
          '<a class="btn btn-sm btn-primary' + pOff + '"' + pTip + ' href="#/objectCheck' +
          (pObj.length ? '?code=' + encodeURIComponent(pObj[0].code) + '&src=project' : '?project=' + encodeURIComponent(r.name) + '&src=project') +
          '">编辑检票事项</a>' +
          '<button class="btn btn-sm' + pOff + '"' + pDis + ' data-act="pushVendor" data-scope="project" data-key="' + esc(r.name) + '">推送三方闸机</button>' +
          '</div>' +
          (pObj.length
            ? '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">事项</span>' +
              '<span class="sect-src">' + esc(pObj[0].code) + ' · ' + esc(pObj[0].name) + '</span></div>' +
              '<div class="sect-body">' + checkSections(pObj[0], pObj[0].type) + '</div></div>'
            : '<div class="inline-note" style="margin-top:14px">该项目还没有项目级检票事项。点「编辑检票事项」会打开新建表单，项目已带入，补全名称即可；保存后自动进入入口规则配置。</div>')
      };
    }
  });

  PAGE.sessions = listPage({
    title: '场次列表',
    desc: '场次由接入机构自动进来（主动推送实时落库 / 定时拉取自动同步），不人工新增，所以只记录接入时间。场次是检票事项的唯一锚点：单个场次可在详情里点「编辑检票事项」，没有就打开新建表单（场次与项目已带入），保存后自动跳到入口规则配置。票数据未处理的场次不能检票，需勾选后批量处理。',
    rows: M.sessions,
    sel: true,
    /* 场次由接入机构自动进来，没有人工操作，所以不展示操作人 / 操作时间，只留接入时间 */
    opCols: false,
    placeholder: '搜索场次 / 项目',
    /* 从项目详情跳过来时按项目名预置搜索，等价于手动输入 */
    query: function (qs) {
      var m = /project=([^&]*)/.exec(qs || '');
      if (!m) return;
      var q = $('#q');
      if (q) { q.value = decodeURIComponent(m[1]); applyFilters(); }
    },
    filters: [
      { label: '接入机构', col: 5, options: ['保利票务系统', '活动系统', '猫眼票务', '大麦网'] },
      { label: '处理状态', col: 7, options: ['已处理', '待处理'] }
    ],
    toolbarActions:
      '<button class="btn btn-primary" data-act="sync">批量处理</button>',
    cols: [
      { t: '场次编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '所属项目', k: 'project' },
      { t: '场次名称', k: 'name', r: function (r) {
        return esc(r.name) + (sessObjects(r.code).length
          ? ' <span class="pill pill-brand" title="该场次已配示例检票事项，点开可看演示数据">演示</span>' : '');
      } },
      { t: '演出场馆', k: 'hall' },
      { t: '接入机构', k: 'org' },
      { t: '接入时间', k: 'syncTime', r: function (r) { return '<span class="mono">' + esc(r.syncTime) + '</span>'; } },
      { t: '处理状态', k: 'syncStatus', r: function (r) { return pill(r.syncStatus); } },
      { t: '关联对象', k: 'objects', r: function (r) { return sessObjects(r.code).length + ' 个'; } },
      { t: '票种数', k: 'tts', r: function (r) { return sessTicketTypes(r.code).length + ' 个'; } }
    ],
    detail: function (r) {
      var obj = sessObjects(r.code)[0];
      var tts = sessTicketTypes(r.code);
      /* 场次票数据已处理，才允许编辑检票事项、推送三方闸机、看监测与明细 */
      var sOk = r.syncStatus === '已处理';
      var sOff = sOk ? '' : ' is-disabled';
      var sTip = sOk ? '' : ' title="' + esc('场次票数据未处理，批量处理后才可操作') + '" onclick="return false"';
      var sDis = sOk ? '' : ' disabled';
      return {
        title: r.name,
        sub: r.code + ' · ' + r.project + ' · ' + r.hall,
        html: kv([['场次编号', r.code, 'mono'], ['票数', r.tickets], ['已检', sessChecked(r.code)],
          ['票种', tts.length + ' 个（票务系统推送）'],
          ['关联对象', sessObjects(r.code).length + ' 个'], ['接入机构', r.org], ['接入时间', r.syncTime],
          ['处理状态', r.syncStatus]]) +
          (r.syncStatus === '待处理'
            ? alertBar('<b>为什么下面按钮不可点</b>　票数据尚未处理完成（分区 / 座位 / 票号未落地），该场次暂不可检票，也不能编辑事项或推送三方闸机。在「场次列表」勾选后点「批量处理」。', 'warn')
            : '') +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm' + sOff + '"' + sDis + ' data-act="ticketUrl">入场监测 URL</button>' +
          '<a class="btn btn-sm' + sOff + '"' + sTip + ' href="#/checkDetails?session=' + encodeURIComponent(r.code) + '">检票过机明细</a>' +
          '<a class="btn btn-sm" href="#/ticketTypes?session=' + encodeURIComponent(r.code) + '">票种列表</a>' +
          '<a class="btn btn-sm btn-primary' + sOff + '"' + sTip + ' href="#/objectCheck' +
          (obj ? '?code=' + encodeURIComponent(obj.code) + '&src=session' : '?session=' + encodeURIComponent(r.code) + '&src=session') +
          '">编辑检票事项</a>' +
          '<button class="btn btn-sm' + sOff + '"' + sDis + ' data-act="pushVendor" data-scope="session" data-key="' + esc(r.code) + '">推送三方闸机</button>' +
          '</div>' +
          (obj
            ? '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">事项</span>' +
              '<span class="sect-src">' + esc(obj.code) + ' · ' + esc(obj.name) + '</span></div>' +
              '<div class="sect-body">' + checkSections(obj, obj.type) + '</div></div>'
            : '<div class="inline-note" style="margin-top:14px">该场次还没有检票事项。点「编辑检票事项」会打开新建表单，场次与项目已带入，补全名称即可；保存后自动进入入口规则配置。</div>') +
          '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">票种</span>' +
          '<span class="sect-src">票务系统随场次推送 · 本地只读 · 共 ' + tts.length + ' 个</span></div>' +
          '<div class="sect-body">' + (tts.length
            ? '<div class="table-wrap"><table class="data"><thead><tr><th>票种</th><th>售价</th><th>每票可验场次数量</th></tr></thead><tbody>' +
              tts.map(function (t) {
                return '<tr><td>' + esc(t.code + ' ' + t.name) + '</td>' +
                  '<td>' + esc(t.price) + '</td><td>' + ttQuotaCell(t) + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="inline-note">该场次还没有推送票种，票数据也未落地，暂不可检票。</div>') +
          '</div></div>'
      };
    }
  });

  PAGE.records = listPage({
    title: '设备通过记录',
    desc: '一次刷证一条记录。身份类型由入口通道类型决定，混合通道再按入口的身份优先级裁决；开启同时验票的设备可能在同一时刻命中多个对象，记录里必须标注 identityType 以便结算与改判。',
    rows: M.records,
    placeholder: '搜索凭证号 / 设备 / 对象',
    filters: [
      { label: '身份类型', col: 4, options: ['票', '演职人员', '双重身份'] },
      { label: '结果', col: 7, options: ['通过', '拒绝', '待选择'] }
    ],
    cols: [
      { t: '设备', k: 'device', r: function (r) { return '<span class="mono">' + esc(r.device) + '</span>'; } },
      { t: '入口', k: 'entrance' },
      { t: '凭证类型', k: 'credType' },
      { t: '凭证号', k: 'cred', r: function (r) { return '<span class="mono">' + esc(r.cred) + '</span>'; } },
      { t: '身份类型', k: 'identity', r: function (r) { return pill(r.identity); } },
      { t: '命中对象', k: 'object' },
      { t: '轮次', k: 'round' },
      { t: '结果', k: 'result', r: function (r) { return pill(r.result); } }
    ],
    detail: function (r) {
      return {
        title: '记录 ' + r.id,
        sub: r.time + ' · ' + r.device + ' · ' + r.entrance,
        html: kv([['凭证', r.credType + ' · ' + r.cred, 'mono'], ['身份类型', r.identity],
          ['命中对象', r.object], ['结果', r.result], ['操作人', r.operator || '—'], ['结算号', r.settle, 'mono']]) +
          '<div class="inline-note" style="margin-top:14px">结算按记录实际采用的身份证认定：仅「票」计入按次结算，演职人员 / 普通过机为 0。双重身份记录在混合通道按入口的身份优先级裁决，落「待选择」时需人工改判。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="rejudge" data-id="' + esc(r.id) + '" data-to="票">改判为票</button>' +
          '<button class="btn btn-sm" data-act="rejudge" data-id="' + esc(r.id) + '" data-to="演职人员">改判为演职人员</button>' +
          '</div>'
      };
    }
  });

  /* 票种由票务系统随场次推送，本地只读；从场次详情进来按场次过滤 */
  PAGE.ticketTypes = {
    title: '票种列表',
    desc: '票种由票务系统随场次一起推送，检票侧只读、不提供新增与修改。项目名称、场次名称与场次时间都从场次表反查，票种本身只带场次编号。「每票可验场次数量」= 这张票能核销几个场次（应与实际覆盖场次数一致）；同一场次能刷几次归检票事项的票种配置管。',
    render: function () {
      var m = /[?&]session=([^&]+)/.exec(location.hash || '');
      var ses = m ? decodeURIComponent(m[1]) : '';
      var rows = ses ? M.ticketTypes.filter(function (t) { return ttSessions(t).indexOf(ses) >= 0; }) : M.ticketTypes;
      var se = ses ? M.sessions.filter(function (s) { return s.code === ses; })[0] : null;
      var banner = ses
        ? '<div class="panel" style="margin-bottom:16px"><div class="panel-body" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span class="pill pill-brand">按场次筛选</span><b>' + esc(ses) + (se ? ' · ' + esc(se.project + ' ' + se.name) : '') + '</b>' +
          '<span class="sect-src">共 ' + rows.length + ' 个票种 · 票务系统推送</span>' +
          '<a class="btn btn-sm" href="#/ticketTypes" style="margin-left:auto">查看全部票种</a></div></div>'
        : '';
      var cols = [
        { t: '项目名称', k: 'project', r: function (r) { return esc(ttProject(r)); } },
        { t: '票种编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
        { t: '票种名称', k: 'name' },
        { t: '场次名称', k: 'session', r: function (r) { return ttSessNames(r); } },
        { t: '场次时间', k: 'time', r: function (r) { return ttSessTimes(r); } },
        { t: '售价', k: 'price' },
        { t: '每票可验场次数量', k: 'quota', r: function (r) { return ttQuotaCell(r); } }
      ];
      return pageHead(this.title, this.desc) + banner +
        panel(toolbar({ placeholder: '搜索票种名称 / 编号' }) +
          table(cols, rows, { click: true }) +
          '<div class="table-foot">共 ' + rows.length + ' 个票种 · 由票务系统随场次推送，本地不可新增或修改</div>');
    },
    mount: function () {
      bindFilters();
      bindRows(M.ticketTypes, function (r) {
        var sess = ttSessions(r);
        openDrawer(r.name, r.code,
          kv([['票种编号', r.code, 'mono'], ['项目名称', ttProject(r)], ['场次名称', ttSessList(r).map(function (s) { return s.code + ' · ' + s.name; }).join(' / ')],
            ['售价', r.price],
            ['每票可验场次数量', r.quota + ' 场（可核销场次数）'],
            ['数据来源', '票务系统推送 · 本地只读']]) +
          '<div class="inline-note" style="margin-top:14px">' +
          (r.quota > 1
            ? '多场票：出票时一次性拆成 ' + r.quota + ' 条场次明细，每条独立核销一次，互不占用额度。'
            : '单场票：一条场次明细，核销一次即用尽本场额度。') +
          '每票可验场次数量是票面事实，检票侧不提供修改入口；同一场次能刷几次由检票事项配置，需要调整请在票务系统改票种后重新推送。</div>' +
          '<div class="inline-note" style="margin-top:10px' + (ttQuotaOk(r) ? '' : ';border-color:#F2DCB6;background:var(--warn-soft);color:var(--warn)') + '">' +
          (ttQuotaOk(r)
            ? '额度校验：每票可验场次数量 ' + r.quota + ' 场 = 实际覆盖 ' + sess.length + ' 场，一致。'
            : '额度校验：每票可验场次数量 ' + r.quota + ' 场 ≠ 实际覆盖 ' + sess.length + ' 场，推送数据不一致，请票务侧修正后重推。') +
          '</div>' +
          '<a class="btn btn-sm" href="#/sessions" style="margin-top:12px">回场次列表</a>');
      });
    }
  };

  PAGE.staffCompanies = listPage({
    title: '演职公司列表',
    desc: '公司是人员的归属主体，记录对接人与联系方式，便于临时人员核验和责任追溯。',
    rows: M.staffCompanies,
    placeholder: '搜索公司名称 / 联系人',
    filters: [{ label: '状态', col: 5, options: ['启用', '停用'] }],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="company">新增公司</button>',
    cols: [
      { t: '公司编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '公司名称', k: 'name' },
      { t: '人员数', k: 'people' },
      { t: '联系人', k: 'contact' },
      { t: '联系方式', k: 'phone', r: function (r) { return '<span class="mono">' + esc(r.phone) + '</span>'; } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(r.status) + '<button class="btn btn-sm" data-act="toggleCompany" data-key="' + esc(r.code) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
      } }
    ],
    detail: function (r) {
      return {
        title: r.name, sub: r.code,
        html: kv([['人员数', r.people], ['联系人', r.contact], ['联系方式', r.phone, 'mono'], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">公司下的人员在「演职人员列表」维护，证件级别在公司内维护。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="toggleCompany" data-key="' + esc(r.code) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<a class="btn btn-sm" href="#/staff?company=' + encodeURIComponent(r.name) + '">人员列表</a>' +
          '<a class="btn btn-sm" href="#/certLevels?company=' + encodeURIComponent(r.name) + '">证件级别</a>' +
          '</div>'
      };
    }
  });

  PAGE.certLevels = listPage({
    title: '证件级别管理',
    desc: '证件级别由演职公司维护，只定义级别名称。有效期只属于人员档案，级别上不重复记有效期。',
    rows: M.certLevels,
    opCols: false,
    placeholder: '搜索证件级别',
    filters: [
      { label: '演职公司', col: 1, options: M.staffCompanies.map(function (c) { return c.name; }) }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="certLevel">新增证件级别</button>',
    cols: [
      { t: '演职公司名称', k: 'company' },
      { t: '证件级别', k: 'name' },
      { t: '操作人', k: 'op' },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime) + '</span>'; } }
    ],
    detail: function (r) {
      return {
        title: r.name,
        sub: r.company,
        html: kv([['演职公司', r.company], ['证件级别', r.name],
          ['操作人', r.op], ['操作时间', r.opTime]]) +
          '<div class="inline-note" style="margin-top:14px">这里只管级别本身。通道规则与设备在入口维护，避免同一规则有两个写入口。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<a class="btn btn-sm" href="#/staff?company=' + encodeURIComponent(r.company) + '">人员列表</a>' +
          '<button class="btn btn-sm" data-act="add" data-form="certLevel">编辑</button>' +
          '</div>'
      };
    }
  });

  PAGE.staff = listPage({
    title: '演职人员列表',
    desc: '人员随场次自动带入对象。身份识别决定刷证时用 RFID 还是身份证，证件级别影响可进入的区域。',
    rows: M.staff,
    sel: true,
    placeholder: '搜索姓名 / 证件号 / RFID',
    query: function (qs) {
      var m = /company=([^&]*)/.exec(qs || '');
      if (!m) return;
      var sel = $$('[data-filter]')[0];
      if (sel) { sel.value = decodeURIComponent(m[1]); applyFilters(); }
    },
    filters: [
      { label: '所属公司', col: 5, options: ['星海舞美有限公司', '城市芭蕾舞团', '临时装卸队'] },
      { label: '状态', col: 9, options: ['开通', '关闭'] }
    ],
    toolbarActions:
      '<button class="btn btn-primary" data-act="add" data-form="staff">新增人员</button>' +
      '<button class="btn" data-act="export">导出</button>' +
      '<button class="btn" data-act="batchOn">批量开通</button>' +
      '<button class="btn" data-act="batchOff">批量关闭</button>' +
      '<button class="btn" data-act="batchConfig">批量配置</button>' +
      '<button class="btn" data-act="batchDel">批量删除</button>',
    cols: [
      { t: 'RFID', k: 'rfid', r: function (r) { return '<span class="mono">' + esc(r.identityType === 'RFID' ? r.rfid : '—') + '</span>'; } },
      { t: '姓名', k: 'name' },
      { t: '证件类型', k: 'certType' },
      { t: '证件号码', k: 'certNo', r: function (r) { return '<span class="mono">' + esc(r.identityType === 'RFID' ? '—' : r.certNo) + '</span>'; } },
      { t: '所属公司', k: 'company' },
      { t: '证件级别', k: 'certLevel' },
      { t: '有效期至', k: 'validTo' },
      { t: '核验方式', k: 'verify', r: function (r) {
        return r.staffVerify ? esc(r.identityType + ' · ' + r.staffVerify.strength) : '—';
      } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } }
    ],
    detail: function (r) {
      return {
        title: r.name, sub: r.code + ' · ' + r.company,
        html: kv([['身份识别', r.identityType], ['RFID', r.rfid, 'mono'], ['证件类型', r.certType],
          ['证件号码', r.certNo, 'mono'], ['证件级别', r.certLevel],
          ['核验方式', r.staffVerify ? r.identityType + ' · ' + r.staffVerify.strength : '—'],
          ['有效期', r.validFrom + ' ~ ' + r.validTo], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">人员不手工关联对象。生成对象时按参与关系自动带入；刷证时由入口的通道类型决定是否走人员路径。</div>' +
          '<div style="margin-top:14px"><button class="btn btn-sm" data-act="add" data-form="staff">编辑人员</button></div>'
      };
    }
  });

  /* ================= 入口规则编辑器（对象 + 入口 → 策略 / 轮次 / 次数 / 计次 / 计费） ================= */
  var ruleObj = null, ruleDraft = [];

  /* 入口下拉：按允许的通道类型过滤，票类对象只应走观众 / 混合通道 */
  function entOptions(sel, channels) {
    return M.entrances.filter(function (e) {
      return e.code === sel || !channels || channels.indexOf(e.channelType) >= 0;
    }).map(function (e) {
      return '<option value="' + e.code + '"' + (e.code === sel ? ' selected' : '') + '>' + esc(e.code + ' ' + e.name) + '</option>';
    }).join('');
  }
  function stratOptions(sel) {
    var s = M.strategies.filter(function (x) { return x.scope !== '全局'; }).map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(x.id + ' ' + x.name) + '</option>';
    }).join('');
    return '<option value=""' + (sel ? '' : ' selected') + '>未指定 · 回落全局策略</option>' + s;
  }
  function paintRules() {
    $('#modalMask').classList.add('wide');
    $('#modalTitle').textContent = '配置入口规则 · ' + (ruleObj ? ruleObj.code : '');
    var MODES = [
      '自有设备和三方闸机都不计入次数',
      '自有设备计入次数、三方闸机不计入',
      '自有设备计入次数、三方闸机按厂商去重次数只记为1',
      '自有设备和三方闸机检票次数都正常计入'
    ];
    var pool = ruleObj
      ? (ruleObj.type === '场次' ? sessTicketTypes(ruleObj.session) : projTicketTypes(ruleObj.project))
      : [];
    var rows = ruleDraft.map(function (r, i) {
      var mode = ruleMode(r);
      return '<div class="rule-card" data-i="' + i + '">' +
        '<div class="rule-line">' +
        '<div class="rule-fld w-round"><div class="rule-cap">入口备注</div><input class="input" data-r="round" value="' + esc(r.round || '') + '" placeholder="仅说明用，如 首次入场"></div>' +
        '<div class="rule-fld w-ent"><div class="rule-cap">入口</div><select class="select" data-r="entrance">' + entOptions(r.entrance, ['观众通道', '混合通道']) + '</select></div>' +
        '<div class="rule-fld w-strat"><div class="rule-cap">策略</div><select class="select" data-r="strategy">' + stratOptions(r.strategy) + '</select></div>' +
        '<div class="rule-fld w-limit"><div class="rule-cap">该入口可检总次数</div><input class="input" data-r="limit" type="number" min="1" value="' + (r.limit || 1) + '"></div>' +
        '</div>' +
        '<div class="rule-line">' +
        '<div class="rule-fld w-mode"><div class="rule-cap">计次方式</div><select class="select" data-r="mode">' +
          MODES.map(function (v) {
            return '<option' + (mode === v ? ' selected' : '') + '>' + v + '</option>';
          }).join('') + '</select></div>' +
        '<label class="rule-chk"><input type="checkbox" data-r="settle"' + (r.settle ? ' checked' : '') + '> 计入结算</label>' +
        '<button class="btn btn-sm btn-danger rule-del" data-act="ruleDel" data-i="' + i + '">删除</button>' +
        '</div>' +
        '<div class="rule-line">' +
        '<div class="rule-fld" style="flex:1"><div class="rule-cap">可检票种</div>' +
        '<div style="display:flex;gap:16px;margin-bottom:4px">' +
        '<label class="rule-chk"><input type="radio" name="rt_mode_' + i + '" data-r="tmode" value="不限"' +
          (ruleTtMode(r) !== '限定' ? ' checked' : '') + '> 不限票种</label>' +
        '<label class="rule-chk"><input type="radio" name="rt_mode_' + i + '" data-r="tmode" value="限定"' +
          (ruleTtMode(r) === '限定' ? ' checked' : '') + '> 限定票种</label>' +
        '</div>' +
        '<div class="rule-tt" style="display:' + (ruleTtMode(r) === '限定' ? 'flex' : 'none') + ';gap:14px;flex-wrap:wrap">' +
        (pool.length ? pool.map(function (t) {
          var on = (r.tickets || []).indexOf(t.code) >= 0;
          return '<label class="rule-chk"><input type="checkbox" data-r="ticket" value="' + esc(t.code) + '"' +
            (on ? ' checked' : '') + '> ' + esc(t.name) + '</label>';
        }).join('') : '<span class="sect-src">本场次还没有推送票种</span>') +
        '</div></div></div></div>';
    }).join('') || '<div class="inline-note">尚未配置入口规则。</div>';
    $('#modalBody').innerHTML =
      '<div class="inline-note">一条规则 = 一个入口 + 一套策略 + 一份票种口径。同一入口可以配多条规则，用「可检票种」区分不同票种的不同次数（同一入口最多一条「不限票种」）；入口备注只是给人看的说明，不参与判定。策略可被多条规则复用；设备仍由入口承载，不在规则上绑定。票类对象只能选观众通道或混合通道的入口。可检次数按入口合计：一张票在该入口（含入口下全部设备）一共能检几次，不是每台设备各算一次。可检票种选「限定票种」时才按勾选放行，一个都不勾表示该入口任何票种都检不了。</div>' +
      '<div class="alert alert-info"><b>校验规则</b>　① 同一入口可以配多条规则，但最多一条「不限票种」，否则与限定票种的规则重叠、无法判定；② 同一票种不能出现在同一入口的两条规则里；③ 选「限定票种」却一个都不勾时，该入口任何票种都检不了。</div>' +
      '<div id="ruleErr"></div>' +
      '<div style="margin-top:12px">' + rows + '</div>' +
      '<button class="btn btn-sm" data-act="ruleAdd" style="margin-top:6px">＋ 添加入口规则</button>';
    $$('[data-r="tmode"]').forEach(function (r) {
      r.addEventListener('change', function () {
        var card = r.closest('.rule-card');
        var box = card ? card.querySelector('.rule-tt') : null;
        var v = card ? card.querySelector('[data-r="tmode"]:checked').value : '不限';
        if (box) box.style.display = v === '限定' ? 'flex' : 'none';
      });
    });
    var mb = $('#modalBody');
    if (mb) {
      mb.oninput = function () { validateRules(); };
      mb.onchange = function () { validateRules(); };
    }
    validateRules();
  }
  function syncRuleDraft() {
    if (!$('#modalBody') || !$$('#modalBody .rule-card').length) return;
    ruleDraft = $$('#modalBody .rule-card').map(function (row) {
      var mode = row.querySelector('[data-r="mode"]').value;
      var tks = [];
      $$('[data-r="ticket"]', row).forEach(function (c) { if (c.checked) tks.push(c.value); });
      return {
        entrance: row.querySelector('[data-r="entrance"]').value,
        round: row.querySelector('[data-r="round"]').value.trim(),
        strategy: row.querySelector('[data-r="strategy"]').value,
        limit: +row.querySelector('[data-r="limit"]').value || 1,
        count: mode.indexOf('都不计入次数') < 0,
        vendorMode: mode.indexOf('按厂商去重') >= 0 ? '三方闸机按厂商去重只记1次'
          : mode.indexOf('都正常计入') >= 0 ? '三方闸机检票次数正常计入' : '三方闸机不计入',
        settle: row.querySelector('[data-r="settle"]').checked,
        tickets: tks,
        ticketMode: (row.querySelector('[data-r="tmode"]:checked') || {}).value || '不限'
      };
    });
  }
  /* 校验失败时保持弹窗打开，并恢复宽屏形态（modal-ok 已先调用过 closeModal） */
  function keepRulesOpen() {
    modalAction = saveRules;
    $('#modalMask').classList.add('wide');
    $('#modalMask').hidden = false;
  }
  /* 入口规则实时校验：红条常驻，通过后自动清空（放行） */
  function validateRules() {
    var box = $('#ruleErr');
    if (!box) return [];
    syncRuleDraft();
    var errs = [];
    if (!ruleDraft.length) errs.push('至少需要一条入口规则');
    var byEnt = {};
    ruleDraft.forEach(function (r) { (byEnt[r.entrance] = byEnt[r.entrance] || []).push(r); });
    Object.keys(byEnt).forEach(function (k) {
      var list = byEnt[k];
      var open = list.filter(function (x) { return ruleTtMode(x) === '不限'; });
      if (open.length > 1 || (open.length === 1 && list.length > 1)) {
        errs.push('入口「' + entName(k) + '」的票种口径重叠：最多一条「不限票种」，或全部改成「限定票种」');
      }
      var used = {};
      list.forEach(function (x) {
        if (ruleTtMode(x) === '限定' && !(x.tickets || []).length) {
          errs.push('入口「' + entName(k) + '」选了限定票种但一个都没勾，该入口不检任何票种');
        }
        (x.tickets || []).forEach(function (code) {
          if (used[code]) errs.push('入口「' + entName(k) + '」的票种「' + ttLabel(code) + '」在两条规则里重复');
          used[code] = true;
        });
      });
    });
    box.innerHTML = errs.length ? alertBar('<b>校验未通过</b>　' + errs.join('；'), 'error') : '';
    return errs;
  }
  function saveRules() {
    var o = ruleObj;
    if (!o) return;
    var errs = validateRules();
    if (errs.length) { toast(errs[0]); keepRulesOpen(); return; }
    o.rules = ruleDraft;
    o.updated = nowStr();
    toast('已保存 ' + o.rules.length + ' 条入口规则');
    closeDrawer(); route();
  }
  function openRulesEditor(code) {
    var o = M.objects.filter(function (x) { return x.code === code; })[0];
    if (!o) return;
    if (o.type !== '场次' && o.type !== '项目') { toast('只有场次型或项目型检票事项需要配置入口规则'); return; }
    ruleObj = o;
    ruleDraft = (o.rules || []).map(function (r) { return Object.assign({}, r); });
    if (!ruleDraft.length) ruleDraft.push({ entrance: M.entrances[0].code, round: '首次入场', strategy: '', limit: 1, count: true, settle: true, vendorMode: '不计入' });
    paintRules();
    modalAction = saveRules;
    $('#modalMask').hidden = false;
  }

  /* ================= 通行入口弹窗（演职人员 / 普通过机） ================= */
  /* 与票类对象共用「配置入口规则」按钮，但弹窗内容不同：不配策略 / 次数 / 票种，
     只选这组身份能从哪些入口过——空间与设备仍由入口侧承载，事项只存编号。 */
  var entRuleObj = null;
  function entRuleAllow(o) {
    return o && o.type === '普通过机' ? ['过机通道'] : ['演职人员通道', '混合通道'];
  }
  function entRulePool(o) {
    var allow = entRuleAllow(o);
    var picked = entArr(o.entrance);
    return M.entrances.filter(function (e) {
      return allow.indexOf(e.channelType) >= 0 || picked.indexOf(e.code) >= 0;
    });
  }
  function entPicks() {
    return $$('[data-ent-pick]').filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
  }
  function validateEntRules() {
    var picks = entPicks();
    var sum = $('#entSum');
    if (sum) {
      sum.textContent = '已选 ' + picks.length + ' 个入口' +
        (picks.length ? '：' + picks.map(entName).join(' / ') : '（未选）');
    }
    var box = $('#entErr');
    if (!box) return [];
    var errs = [];
    if (!picks.length) errs.push('至少选择一个通行入口，否则该事项没有可通行设备');
    var noDev = picks.filter(function (code) {
      var e = entOf(code);
      return e && !entDevices(e).length;
    });
    if (noDev.length) errs.push('入口 ' + noDev.join('、') + ' 还没有绑定设备，配了也过不了机');
    box.innerHTML = errs.length
      ? alertBar('<b>' + (picks.length ? '提示' : '校验未通过') + '</b>　' + errs.join('；'), picks.length ? 'warn' : 'error')
      : '';
    return errs;
  }
  function paintEntRules() {
    var o = entRuleObj;
    if (!o) return;
    var allow = entRuleAllow(o);
    var picked = entArr(o.entrance);
    $('#modalMask').classList.add('wide');
    $('#modalTitle').textContent = (o.type === '普通过机' ? '配置过机通行入口' : '配置演职人员通行入口') + ' · ' + o.code;
    var rows = entRulePool(o).map(function (e) {
      var devs = entDevices(e);
      var bad = allow.indexOf(e.channelType) < 0;
      return '<tr>' +
        '<td class="sel"><input type="checkbox" data-ent-pick value="' + esc(e.code) + '"' +
        (picked.indexOf(e.code) >= 0 ? ' checked' : '') + (bad ? ' disabled' : '') + '></td>' +
        '<td class="mono">' + esc(e.code) + '</td>' +
        '<td>' + esc(e.name) + '</td>' +
        '<td>' + pill(e.channelType) + (bad ? ' <span class="sect-src">通道不匹配</span>' : '') + '</td>' +
        '<td>' + esc((e.zone || '—') + ' · ' + (e.floor || '—')) + '</td>' +
        '<td>' + (devs.length ? esc(devs.map(function (d) { return d.code; }).join(' / '))
          : '<span style="color:#B54708">未绑定设备</span>') + '</td>' +
        '<td>' + pill(e.status) + '</td></tr>';
    }).join('');
    $('#modalBody').innerHTML =
      '<div class="inline-note">一个事项 = 一组通行入口。这里只选「从哪个点过」，入口的空间规则、闸机与设备仍在「入口列表 / 设备列表」维护，事项不重复存。' +
      (o.type === '普通过机'
        ? '普通过机只列「过机通道」的入口：只记通行、不核销次数。'
        : '演职人员只列「演职人员通道」与「混合通道」的入口：凭证与核验强度在「演职人员列表」按人维护。') +
      '未选任何入口 = 没有可通行设备，刷证不会命中本事项。</div>' +
      '<div class="alert alert-info"><b>通道与设备</b>　通道类型与设备连接类型一一对应：过机通道只绑「仅过机」设备，演职人员通道只绑「仅演职人员」设备，混合通道绑「验票+演职人员」设备；要改通道类型请去入口编辑，不在这里改。</div>' +
      '<div id="entErr"></div>' +
      '<div class="table-wrap" style="margin-top:12px"><table class="data"><thead><tr>' +
      '<th class="sel"></th><th>入口编号</th><th>入口名称</th><th>通道类型</th><th>空间</th><th>设备</th><th>状态</th>' +
      '</tr></thead><tbody>' +
      (rows || '<tr><td colspan="7">当前没有可用入口，请先到「入口列表」新增对应通道类型的入口</td></tr>') +
      '</tbody></table></div>' +
      '<div class="inline-note" id="entSum" style="margin-top:12px"></div>';
    var mb = $('#modalBody');
    if (mb) mb.onchange = function () { validateEntRules(); };
    validateEntRules();
  }
  function keepEntOpen() {
    modalAction = saveEntRules;
    $('#modalMask').classList.add('wide');
    $('#modalMask').hidden = false;
  }
  function saveEntRules() {
    var o = entRuleObj;
    if (!o) return;
    var picks = entPicks();
    if (!picks.length) {
      toast('至少选择一个通行入口');
      keepEntOpen();
      return;
    }
    o.entrance = picks;
    o.updated = nowStr();
    toast('已保存 ' + picks.length + ' 个通行入口（' + o.code + '）');
    closeDrawer();
    route();
  }
  function openEntRulesEditor(code) {
    var o = M.objects.filter(function (x) { return x.code === code; })[0];
    if (!o) return;
    entRuleObj = o;
    paintEntRules();
    modalAction = saveEntRules;
    $('#modalMask').hidden = false;
  }

  /* ================= 检票明细（票级数据，一行一张票） ================= */
  function nowStr() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  /* 批量手动检票：只处理未检票的票，并写一条通过记录（来源：手动补录），保持「状态来自通过记录」的一致性 */
  function manualCheck() {
    var keys = selectedKeys();
    if (!keys.length) { toast('请先勾选要手动检票的票'); return; }
    var picked = M.checkDetails.filter(function (r) { return keys.indexOf(r.tn) >= 0; });
    var pending = picked.filter(function (r) { return cdStatus(r) !== '已检票'; });
    var skipped = picked.length - pending.length;
    if (!pending.length) { toast('所选 ' + picked.length + ' 张都已检票，不重复核销'); return; }
    var t = nowStr();
    $('#modalTitle').textContent = '批量手动检票（已选 ' + picked.length + ' 张）';
    $('#modalBody').innerHTML =
      '<div class="inline-note">用于设备故障、通道临时关闭等场景的补录。确认后写入一条通过记录（来源：手动补录），明细同步变为已检票。</div>' +
      kv([['已选票数', picked.length + ' 张'], ['将检票', pending.length + ' 张'],
        ['已检票（跳过）', skipped + ' 张'], ['检票时间', t, 'mono'],
        ['计费口径', '票计 1 次，按对象去重，不因多入口重复计次']]);
    modalAction = function () {
      pending.forEach(function (r) {
        var o = M.objects.filter(function (x) { return x.session === r.session; })[0];
        var ent = o ? objEnts(o).map(entName).join(' / ') : '—';
        M.records.push({
          id: 'R-' + (1000 + M.records.length + 1),
          time: t, device: '手动补录', entrance: ent,
          credType: '票码', cred: r.tn, identity: '票',
          object: o ? o.code : '—', round: '手动补录', result: '通过',
          settle: 'ST-M-' + String(r.tn).replace(/[^0-9]/g, '').slice(-4),
          operator: '王芳'
        });
      });
      toast('已完成手动检票 ' + pending.length + ' 张' + (skipped ? '，跳过已检票 ' + skipped + ' 张' : ''));
      route();
    };
    $('#modalMask').hidden = false;
  }

  /* 检票明细的入口 / 设备 / 时间 / 次数 / 状态全部由通过记录聚合，票本身不存这些字段 */
  function cdRecords(tn) {
    return M.records.filter(function (x) { return x.cred === tn; });
  }
  function cdPass(tn) {
    return cdRecords(tn).filter(function (x) { return x.result === '通过'; });
  }
  function cdTimes(r) { return cdPass(r.tn).length; }
  function cdLastRec(r) {
    var a = cdPass(r.tn);
    return a.length ? a[a.length - 1] : null;
  }
  function cdTicketType(r) { return M.ticketTypes.filter(function (t) { return t.code === r.tt; })[0] || null; }
  /* 场次检票截止 = 开演时间 + 全局策略「开始后」分钟；解析不到场次时间就不判过期 */
  function cdDeadline(r) {
    var se = M.sessions.filter(function (s) { return s.code === r.session; })[0];
    var st = sessStart(se);
    if (!st) return null;
    var def = M.strategies.filter(function (x) { return x.isDefault; })[0];
    return new Date(st.getTime() + (def ? def.after : 30) * 60000);
  }
  /* 状态只看本行（票 × 场次）的通过记录：每票可验场次数量按场算，一场只有一次额度，
     有过通过记录即已使用；0 次有拒绝 = 已拒绝；0 次且已过截止 = 已过期 */
  function cdStatus(r) {
    if (cdTimes(r) > 0) return '已使用';
    if (cdRecords(r.tn).filter(function (x) { return x.result === '拒绝'; }).length) return '已拒绝';
    var dl = cdDeadline(r);
    if (dl && new Date() > dl) return '已过期';
    return '未使用';
  }

  /* 整票视角：按订单汇总，一张票一行；额度按场次算，已验几个场 / 共几个场 */
  function cdOrderRows(order) {
    return M.checkDetails.filter(function (x) { return x.order === order; });
  }
  function cdOrderStat(order) {
    var rows = cdOrderRows(order), times = 0, covered = 0, rejected = 0, last = null;
    rows.forEach(function (r) {
      var n = cdTimes(r);
      times += n;
      if (n > 0) covered++;
      if (!n && cdRecords(r.tn).filter(function (x) { return x.result === '拒绝'; }).length) rejected++;
      var lr = cdLastRec(r);
      if (lr && (!last || lr.time > last)) last = lr.time;
    });
    var state;
    if (covered >= rows.length) state = '已使用';
    else if (times > 0) state = '使用中';
    else if (rejected) state = '已拒绝';
    else {
      var allPast = rows.every(function (r) { var dl = cdDeadline(r); return dl && new Date() > dl; });
      state = allPast ? '已失效' : '未使用';
    }
    return { rows: rows, times: times, covered: covered, state: state, last: last || '—' };
  }
  function cdOrders(rows) {
    var seen = {}, out = [];
    rows.forEach(function (r) {
      if (seen[r.order]) return;
      seen[r.order] = 1;
      var st = cdOrderStat(r.order), t = cdTicketType(st.rows[0]);
      out.push({
        code: r.order, order: r.order, phone: r.phone, project: r.project,
        tns: st.rows.map(function (x) { return x.tn; }).join(' / '),
        tt: t ? t.code + ' ' + t.name : '—',
        name: st.rows[0].name, cert: st.rows[0].cert,
        times: st.times, covered: st.covered, total: st.rows.length,
        state: st.state, last: st.last
      });
    });
    return out;
  }

  var ORDER_COLS = [
    { t: '订单编号', k: 'order', r: function (r) { return '<span class="mono">' + esc(r.order) + '</span>'; } },
    { t: '手机号', k: 'phone' },
    { t: '项目', k: 'project' },
    { t: '票号', k: 'tns', r: function (r) { return '<span class="mono">' + esc(r.tns) + '</span>'; } },
    { t: '票种', k: 'tt' },
    { t: '姓名', k: 'name' },
    { t: '证件号码', k: 'cert', r: function (r) { return '<span class="mono">' + esc(r.cert) + '</span>'; } },
    { t: '已验场次', k: 'covered', r: function (r) { return r.covered + ' / ' + r.total + ' 场'; } },
    { t: '整票状态', k: 'state', r: function (r) { return pill(r.state); } },
    { t: '最近检票', k: 'last', r: function (r) { return '<span class="mono">' + esc(r.last) + '</span>'; } }
  ];

  var DETAIL_COLS = [
    { t: '订单编号', k: 'order', r: function (r) { return '<span class="mono">' + esc(r.order) + '</span>'; } },
    { t: '手机号', k: 'phone' },
    { t: '项目', k: 'project' },
    { t: '场次', k: 'session', r: function (r) { return '<span class="mono">' + esc(r.session) + '</span>'; } },
    { t: '分区', k: 'zone' },
    { t: '楼层', k: 'floor' },
    { t: '排号', k: 'row' },
    { t: '座位号', k: 'seat' },
    { t: '票号（T.N 码）', k: 'tn', r: function (r) { return '<span class="mono">' + esc(r.tn) + '</span>'; } },
    { t: '票价', k: 'price' },
    { t: '票种', k: 'tt', r: function (r) {
      var t = cdTicketType(r);
      return t ? esc(t.code + ' ' + t.name) : '—';
    } },
    { t: '实名', k: 'realname' },
    { t: '入口名称', k: 'entrance', r: function (r) { var x = cdLastRec(r); return x ? esc(x.entrance) : '—'; } },
    { t: '检票设备', k: 'device', r: function (r) { var x = cdLastRec(r); return x ? '<span class="mono">' + esc(x.device) + '</span>' : '—'; } },
    { t: '姓名', k: 'name' },
    { t: '证件号码', k: 'cert', r: function (r) { return '<span class="mono">' + esc(r.cert) + '</span>'; } },
    { t: '检票时间', k: 'time', r: function (r) { var x = cdLastRec(r); return '<span class="mono">' + esc(x ? x.time : '—') + '</span>'; } },
    { t: '检票次数', k: 'times', r: function (r) { return cdTimes(r); } },
    { t: '检票状态', k: 'status', r: function (r) { return pill(cdStatus(r)); } }
  ];
  PAGE.checkDetails = {
    title: '检票过机明细',
    desc: '票级明细，一行 = 一张票 × 一个场次（套票按场拆成多行，各场独立核销）。每票可验场次数量按场算，一场只有一次额度，所以状态只有：未使用 / 已使用 / 已拒绝 / 已过期；同一场次能刷几次（进出、复检）由检票事项配置，不影响本场状态。',
    render: function () {
      var m = /[?&]session=([^&]+)/.exec(location.hash || '');
      var ses = m ? decodeURIComponent(m[1]) : '';
      var rows = ses ? M.checkDetails.filter(function (r) { return r.session === ses; }) : M.checkDetails;
      var se = ses ? M.sessions.filter(function (s) { return s.code === ses; })[0] : null;
      var banner = ses
        ? '<div class="panel" style="margin-bottom:16px"><div class="panel-body" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span class="pill pill-brand">按场次筛选</span><b>' + esc(ses) + (se ? ' · ' + esc(se.project + ' ' + se.name) : '') + '</b>' +
          '<span class="sect-src">共 ' + rows.length + ' 条</span>' +
          '<a class="btn btn-sm" href="#/checkDetails" style="margin-left:auto">查看全部场次</a></div></div>'
        : '';
      var view = /[?&]view=ticket/.test(location.hash || '');
      var qs = ses ? '?session=' + encodeURIComponent(ses) : '';
      var toggle = '<div style="display:flex;gap:6px">' +
        '<a class="btn btn-sm' + (view ? '' : ' btn-primary') + '" href="#/checkDetails' + qs + '">场次明细</a>' +
        '<a class="btn btn-sm' + (view ? ' btn-primary' : '') + '" href="#/checkDetails?view=ticket' + (ses ? '&session=' + encodeURIComponent(ses) : '') + '">整票</a></div>';
      if (view) {
        var orders = cdOrders(rows);
        return pageHead(this.title, this.desc, toggle) + banner +
          panel(toolbar({ placeholder: '搜索订单编号 / 姓名 / 证件号码' }) +
            table(ORDER_COLS, orders, { click: true }) +
            '<div class="table-foot">共 ' + orders.length + ' 张票 · 按订单汇总 · 点击行看各场次明细</div>');
      }
      return pageHead(this.title, this.desc, toggle) + banner +
        panel(toolbar({
          placeholder: '搜索订单编号 / 证件号码 / 姓名',
          filters: [
            { label: '入口名称', col: 13, options: ['东入口', '西入口', '贵宾入口', '演职人员通道'] },
            { label: '检票状态', col: 19, options: ['未使用', '已使用', '已拒绝', '已过期'] }
          ],
          actions: '<button class="btn btn-primary" data-act="manualCheck">批量手动检票</button>'
        }) + table(DETAIL_COLS, rows, { sel: true }) +
          '<div class="table-foot">共 ' + rows.length + ' 条 · 本地 Mock 数据</div>');
    },
    mount: function () {
      bindFilters();
      var m = /[?&]session=([^&]+)/.exec(location.hash || '');
      var ses = m ? decodeURIComponent(m[1]) : '';
      var rows = ses ? M.checkDetails.filter(function (r) { return r.session === ses; }) : M.checkDetails;
      if (/[?&]view=ticket/.test(location.hash || '')) {
        bindRows(cdOrders(rows), function (o) {
          var st = cdOrderStat(o.order);
          var sessRows = st.rows.map(function (r) {
            return '<tr><td class="mono">' + esc(r.session) + '</td><td class="mono">' + esc(r.tn) + '</td>' +
              '<td>' + esc(r.zone + ' · ' + r.row + r.seat) + '</td>' +
              '<td>' + cdTimes(r) + ' 次</td>' +
              '<td>' + pill(cdStatus(r)) + '</td></tr>';
          }).join('');
          var recRows = [];
          st.rows.forEach(function (r) {
            cdRecords(r.tn).forEach(function (x, i) {
              var dv = M.devices.filter(function (d) { return d.code === x.device; })[0];
              recRows.push('<tr><td class="mono">' + esc(r.session) + '</td><td>' + (i + 1) + '</td>' +
                '<td class="mono">' + esc(x.time) + '</td><td class="mono">' + esc(x.device) + '</td>' +
                '<td>' + esc(dv ? dv.type : '手动') + '</td><td>' + esc(x.entrance) + '</td>' +
                '<td>' + esc(x.round || '—') + '</td><td>' + esc(x.operator || '—') + '</td>' +
                '<td>' + pill(x.result) + '</td><td class="mono">' + esc(x.settle || '—') + '</td></tr>');
            });
          });
          openDrawer(o.name === '—' ? o.order : o.name,
            o.order + ' · ' + o.project + ' · ' + o.tt,
            kv([['订单编号', o.order, 'mono'], ['手机号', o.phone],
              ['整票进度', st.times + ' / ' + st.cap + ' 次 · 覆盖 ' + st.covered + ' / ' + st.rows.length + ' 场'],
              ['整票状态', st.state], ['最近检票', st.last]]) +
            '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">各场次明细</span>' +
            '<span class="sect-src">一行一个场次 · 各场独立核销</span></div><div class="sect-body">' +
            '<div class="table-wrap"><table class="data"><thead><tr><th>场次</th><th>票号</th><th>座位</th><th>本场通过</th><th>场次状态</th></tr></thead><tbody>' +
            sessRows + '</tbody></table></div></div></div>' +
            '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">检票记录</span>' +
            '<span class="sect-src">来源：通过记录 · 一次刷证一条</span></div><div class="sect-body">' +
            (recRows.length
              ? '<div class="table-wrap"><table class="data"><thead><tr><th>场次</th><th>序号</th><th>检票时间</th><th>设备编号</th><th>设备类型</th><th>入口</th><th>轮次</th><th>操作人</th><th>结果</th><th>结算号</th></tr></thead><tbody>' +
                recRows.join('') + '</tbody></table></div>'
              : '<div class="inline-note">该票尚无检票记录。</div>') + '</div></div>' +
            '<div class="inline-note" style="margin-top:10px">整票口径：额度按场次算，已验场次 = 有通过记录的场次数 / 这张票覆盖的场次数；全部场次都验过才算「已使用」，只验了一部分是「使用中」。同一场次多次刷卡（进出、复检）只算 1 次核销，由入口规则控制放行次数。</div>');
        });
        return;
      }
      var all = $('#selAll');
      if (all) {
        all.addEventListener('change', function () {
          $$('.rowSel').forEach(function (c) { c.checked = all.checked; });
        });
      }
      $$('.rowSel').forEach(function (c) {
        c.addEventListener('click', function (e) { e.stopPropagation(); });
      });
      bindRows(rows, function (r) {
        var recs = cdRecords(r.tn);
        var hist = recs.length
          ? '<div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr>' +
            '<th>序号</th><th>检票时间</th><th>设备编号</th><th>设备类型</th><th>入口</th><th>轮次</th><th>操作人</th><th>结果</th><th>结算号</th></tr></thead><tbody>' +
            recs.map(function (x, i) {
              var dv = M.devices.filter(function (d) { return d.code === x.device; })[0];
              return '<tr><td>' + (i + 1) + '</td>' +
                '<td class="mono">' + esc(x.time) + '</td>' +
                '<td class="mono">' + esc(x.device) + '</td>' +
                '<td>' + esc(dv ? dv.type : '手动') + '</td>' +
                '<td>' + esc(x.entrance) + '</td>' +
                '<td>' + esc(x.round || '—') + '</td>' +
                '<td>' + esc(x.operator || '—') + '</td>' +
                '<td>' + pill(x.result) + '</td>' +
                '<td class="mono">' + esc(x.settle || '—') + '</td></tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="inline-note" style="margin-top:10px">该票尚无检票记录。</div>';
        openDrawer(r.name === '—' ? r.tn : r.name, r.tn + ' · ' + r.project + ' ' + r.session,
          kv([['票号', r.tn, 'mono'], ['订单编号', r.order, 'mono'], ['手机号', r.phone],
            ['座位', r.zone + ' · ' + r.floor + ' · ' + r.row + r.seat], ['票价', r.price],
            ['票种', (function () { var t = cdTicketType(r); return t ? t.code + ' ' + t.name : '—'; })()],
            ['每票可验场次数量', (function () { var t = cdTicketType(r); return t ? t.quota + ' 场' : '—'; })()],
            ['实名', r.realname], ['证件号码', r.cert, 'mono'],
            ['检票次数', cdTimes(r) + ' 次'], ['检票状态', cdStatus(r)]]) +
          '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">检票记录</span>' +
          '<span class="sect-src">来源：通过记录 · 一次刷证一条</span></div>' +
          '<div class="sect-body">' + hist + '</div></div>' +
          '<div class="inline-note" style="margin-top:10px">同一张票在多个入口刷证会多出记录，但结算按对象去重，只计 1 次（结算号为空表示不重复计次）。整票额度按场次算：每票可验场次数量是这张票能核销几个场次，本行只反映本场的核销次数。</div>');
      });
    }
  };

  PAGE.passThrough = listPage({
    title: '普通过机规则',
    desc: '过机模式：只记通行记录、不核销次数。可用身份证 / 票码 / RFID 过机，适用对象含演职人员、舞美、媒体，也可以是观众。',
    rows: M.passThrough,
    placeholder: '搜索通道名称',
    filters: [{ label: '受理凭证', col: 3, options: ['身份证', '票码', 'RFID', '其他证件', '无凭证'] },
      { label: '状态', col: 6, options: ['启用', '停用'] }],
    toolbarActions: '<button class="btn btn-primary" data-act="add" data-form="passThrough">新增过机规则</button>',
    cols: [
      { t: '编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '名称', k: 'name' },
      { t: '适用对象', k: 'target' },
      { t: '受理凭证 / 核验', k: 'credType', r: function (r) {
        return esc(r.credType) + '<div style="color:var(--muted);font-size:11px;margin-top:3px">' + esc(r.checkType || '—') + '</div>';
      } },
      { t: '有效期', k: 'valid', r: function (r) {
        return '<span class="mono">' + esc((r.validFrom || '—') + ' ~ ' + (r.validTo || '—')) + '</span>';
      } },
      { t: '关联对象', k: 'objects', r: function (r) { return ptObjects(r.code) + ' 个'; } },
      { t: '状态', k: 'status', r: function (r) {
        return pill(r.status) + '<button class="btn btn-sm" data-act="togglePassThrough" data-key="' + esc(r.code) + '" style="margin-left:6px">' + (r.status === '启用' ? '停用' : '启用') + '</button>';
      } }
    ],
    detail: function (r) {
      return {
        title: r.name, sub: r.code,
        html: kv([['适用对象', r.target], ['受理凭证', r.credType], ['核验强度', r.checkType || '不适用'],
          ['有效期', (r.validFrom || '—') + ' ~ ' + (r.validTo || '—')],
          ['关联对象', ptObjects(r.code) + ' 个'],
          ['结算口径', '只记录通行，不核销次数、不产生 settleSeq'], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">过机模式只是基础数据：不绑设备、不绑入口。设备挂在入口上，对象引用过机模式后再绑定入口，才形成实际通行点。可用身份证 / 票码 / RFID 过机，但都只记通行、不扣减次数。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="togglePassThrough" data-key="' + esc(r.code) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<button class="btn btn-sm" data-act="editPassThrough" data-key="' + esc(r.code) + '">编辑</button></div>'
      };
    }
  });

  /* 演职人员 / 普通过机明细：一次刷证一条，列参考业务台账补齐姓名、公司、证件级别、核验信息等字段 */
  function recDevice(r) {
    return M.devices.filter(function (d) { return d.code === r.device; })[0] || {};
  }

  /* 演职人员明细的「规则」由人员档案派生：身份识别决定凭证，核验强度按人配置；
     刷的凭证与本人身份识别不一致时直接标注，和记录里的「拒绝」对得上 */
  function staffRule(r) {
    var st = M.staff.filter(function (s) { return s.code === r.verifyNo; })[0];
    if (!st || !st.staffVerify) return '—';
    if (st.identityType !== r.credType) return '凭证不匹配 · 应为' + st.identityType;
    return r.credType + ' + ' + st.staffVerify.strength;
  }

  var STAFF_COLS = [
    { t: 'RFID', k: 'cred', r: function (r) { return r.credType === 'RFID' ? '<span class="mono">' + esc(r.cred) + '</span>' : '—'; } },
    { t: '姓名', k: 'name' },
    { t: '证件类型', k: 'credType' },
    { t: '证件号码', k: 'cred', r: function (r) { return r.credType === 'RFID' ? '—' : '<span class="mono">' + esc(r.cred) + '</span>'; } },
    { t: '所属公司', k: 'company' },
    { t: '证件级别', k: 'certLevel' },
    { t: '核验编号', k: 'verifyNo', r: function (r) { return '<span class="mono">' + esc(r.verifyNo || '—') + '</span>'; } },
    { t: '核验名称', k: 'verifyName' },
    { t: '规则', k: 'rule', r: function (r) { return esc(staffRule(r)); } },
    { t: '入口', k: 'entrance' },
    { t: '过机时间', k: 'time', r: function (r) { return '<span class="mono">' + esc(r.time) + '</span>'; } },
    { t: '结果', k: 'result', r: function (r) { return pill(r.result); } }
  ];

  var PT_COLS = [
    { t: '终端编号', k: 'device', r: function (r) { return '<span class="mono">' + esc(r.device || '手动') + '</span>'; } },
    { t: '终端名称', k: 'device', r: function (r) { return esc(recDevice(r).name || '—'); } },
    { t: '所属剧院', k: 'device', r: function (r) { return esc(recDevice(r).theater || '—'); } },
    { t: '类型', k: 'device', r: function (r) { return esc(recDevice(r).type || '—'); } },
    { t: '姓名', k: 'name' },
    { t: '证件类型', k: 'credType' },
    { t: '证件号码', k: 'cred', r: function (r) { return '<span class="mono">' + esc(r.cred) + '</span>'; } },
    { t: '过机时间', k: 'time', r: function (r) { return '<span class="mono">' + esc(r.time) + '</span>'; } },
    { t: '入口', k: 'entrance' },
    { t: '结果', k: 'result', r: function (r) { return pill(r.result); } }
  ];

  function recDrawer(r) {
    var dv = recDevice(r);
    var pairs;
    if (r.identity === '演职人员') {
      pairs = [['记录编号', r.id, 'mono'], ['姓名', r.name || '—'],
        ['RFID', r.credType === 'RFID' ? r.cred : '—', 'mono'], ['证件类型', r.credType],
        ['证件号码', r.credType === 'RFID' ? '—' : r.cred, 'mono'],
        ['所属公司', r.company || '—'], ['证件级别', r.certLevel || '—'],
        ['核验编号', r.verifyNo || '—', 'mono'], ['核验名称', r.verifyName || '—'], ['规则', staffRule(r)],
        ['过机时间', r.time, 'mono'], ['入口', r.entrance],
        ['设备', (r.device || '手动') + (dv.type ? ' · ' + dv.type : ''), 'mono'],
        ['命中事项', r.object || '—'], ['结果', r.result], ['操作人', r.operator || '—']];
    } else {
      pairs = [['记录编号', r.id, 'mono'], ['终端编号', r.device || '手动', 'mono'], ['终端名称', dv.name || '—'],
        ['所属剧院', dv.theater || '—'], ['类型', dv.type || '—'], ['姓名', r.name || '—'],
        ['证件类型', r.credType], ['证件号码', r.cred, 'mono'], ['过机时间', r.time, 'mono'],
        ['入口', r.entrance], ['命中事项', r.object || '—'], ['结果', r.result], ['操作人', r.operator || '—']];
    }
    openDrawer(r.entrance + ' · ' + r.result, r.id + ' · ' + r.time, kv(pairs) +
      '<div class="inline-note" style="margin-top:12px">' +
      (r.identity === '普通过机'
        ? '普通过机只记通行：不核销次数、不产生结算号，凭证与有效期由过机规则决定。'
        : '演职人员按证件有效期放行，不做场次级时间窗校验，同样不计次、不计费。') + '</div>');
  }
  function recordsPage(identity, title, desc, placeholder, cols, filters) {
    return {
      title: title,
      desc: desc,
      render: function () {
        var rows = M.records.filter(function (r) { return r.identity === identity; });
        return pageHead(this.title, this.desc) +
          panel(toolbar({ placeholder: placeholder, filters: filters }) + table(cols, rows) +
            '<div class="table-foot">共 ' + rows.length + ' 条 · 一次刷证一条，不核销次数</div>');
      },
      mount: function () {
        bindFilters();
        var rows = M.records.filter(function (r) { return r.identity === identity; });
        bindRows(rows, recDrawer);
      }
    };
  }

  PAGE.ptRecords = recordsPage('普通过机', '普通过机明细',
    '一次过机一条记录。普通过机只记通行、不核销次数、不产生结算号；凭证与有效期由过机规则决定，终端与入口来自入口绑定。',
    '搜索终端 / 姓名 / 证件号码', PT_COLS, [
      { label: '类型', col: 3, options: ['PDA', '闸机', '三方闸机'] },
      { label: '入口', col: 8, options: ['后台过机点'] },
      { label: '结果', col: 9, options: ['通过', '拒绝'] }
    ]);

  PAGE.staffRecords = recordsPage('演职人员', '演职人员过机明细',
    '一次刷证一条记录。演职人员按证件有效期放行，不做场次级时间窗校验，不计次也不计费；身份冲突时记录会落到「待选择」待改判。',
    '搜索姓名 / 证件号码 / RFID', STAFF_COLS, [
      { label: '证件类型', col: 2, options: ['身份证', 'RFID'] },
      { label: '所属公司', col: 4, options: ['星海舞美有限公司', '城市芭蕾舞团'] },
      { label: '证件级别', col: 5, options: ['一级证件', '二级证件', '临时证件'] },
      { label: '结果', col: 11, options: ['通过', '拒绝'] }
    ]);

  /* ================= 三方闸机（凯斯）检票 ================= */

  /* 票级同步数据：列与筛选完全按三方接口台账，字段直接存在 kaseTickets 里，不做二次拼装 */
  var KASE_COLS = [
    { t: '订单编号', k: 'order', r: function (r) { return '<span class="mono">' + esc(r.order) + '</span>'; } },
    { t: '手机号', k: 'phone' },
    { t: '分区', k: 'zone' },
    { t: '楼层', k: 'floor' },
    { t: '排号', k: 'row' },
    { t: '座位号', k: 'seat' },
    { t: '票价(分)', k: 'price' },
    { t: 'T.N码', k: 'tn', r: function (r) { return '<span class="mono">' + esc(r.tn) + '</span>'; } },
    { t: '姓名', k: 'name' },
    { t: '证件类型', k: 'certType' },
    { t: '证件号码', k: 'certNo', r: function (r) { return '<span class="mono">' + esc(r.certNo) + '</span>'; } },
    { t: '出票时间', k: 'issueTime', r: function (r) { return '<span class="mono">' + esc(r.issueTime) + '</span>'; } },
    { t: '票码状态', k: 'ticketStatus', r: function (r) { return pill(r.ticketStatus); } },
    { t: '传输状态', k: 'transmitStatus' },
    { t: '同步状态', k: 'syncStatus', r: function (r) { return pill(r.syncStatus); } },
    { t: '错误原因', k: 'error', r: function (r) { return r.error ? '<span style="color:var(--danger);font-size:12px;max-width:220px;display:inline-block;text-align:left">' + esc(r.error) + '</span>' : ''; } },
    { t: '检票时间', k: 'checkTime', r: function (r) { return '<span class="mono">' + esc(r.checkTime) + '</span>'; } },
    { t: '设备名称', k: 'device' },
    { t: '检票口名称', k: 'gate' },
    { t: '操作（仅演示非功能）', k: 'op', r: function (r) {
      return r.ticketStatus === '已使用'
        ? '<span class="sect-src">已回传</span>'
        : '<button class="btn btn-sm" data-act="kaseBack" data-key="' + esc(r.code) + '">模拟回传</button>';
    } }
  ];

  function kaseFilterBar() {
    function inp(id, ph, w) {
      return '<input class="input" id="' + id + '" placeholder="' + esc(ph) + '"' +
        (w ? ' style="width:' + w + 'px;min-width:' + w + 'px"' : '') + '>';
    }
    function sel(id, label, opts) {
      return '<select class="select" id="' + id + '"><option value="">' + esc(label) + '</option>' +
        opts.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('') + '</select>';
    }
    return '<div class="toolbar">' +
      '<input class="input" id="q" placeholder="搜索订单编号 / 手机号 / T.N码 / 姓名 / 证件号码">' +
      sel('kf_zone', '分区', ['ASDAFSDFASDFASSDFZXC']) +
      sel('kf_floor', '楼层', ['1楼专属包厢等等楼']) +
      inp('kf_row', '排', 90) + inp('kf_seat', '号', 90) +
      sel('kf_tstatus', '票码状态', ['可使用', '已使用', '已退票']) +
      sel('kf_trans', '传输状态', ['售票', '已检票']) +
      sel('kf_sync', '同步状态', ['同步失败', '同步中', '已同步']) +
      '<div class="spacer"></div>' +
      '<button class="btn" data-act="export">导出</button>' +
      '<button class="btn" data-act="kaseSync">手动同步</button>' +
      '<button class="btn" data-act="kaseSyncSet">自动同步设置</button>' +
      '</div>';
  }

  PAGE.kasePackages = listPage({
    title: '凯斯检票包',
    desc: '一个检票包 = 一个项目 + 一个场次 + 该场次全部票张数据，一次性推给凯斯闸机。推送后闸机离线也能验票，回传的检票状态进「检票数据」。',
    rows: M.kasePackages,
    opCols: false,
    placeholder: '搜索项目 / 场次',
    filters: [
      { label: '项目', col: 0, options: ['新年音乐会', '天鹅湖'] },
      { label: '推送状态', col: 5, options: ['已推送', '部分失败', '待推送'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="kasePushAll">批量推送</button><button class="btn" data-act="export">导出</button>',
    cols: [
      { t: '项目', k: 'project' },
      { t: '场次名称', k: 'name' },
      { t: '演出时间', k: 'showTime', r: function (r) { return '<span class="mono">' + esc(r.showTime) + '</span>'; } },
      { t: '演出场馆', k: 'hall' },
      { t: '已推送 / 票数', k: 'tickets', r: function (r) { return r.pushed + ' / ' + r.tickets; } },
      { t: '推送状态', k: 'status', r: function (r) { return pill(r.status); } },
      { t: '操作人', k: 'op' },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime) + '</span>'; } },
      { t: '操作', k: 'op2', r: function (r) {
        return '<a class="link" href="#/kaseTickets">检票数据</a>' +
          '<button class="btn btn-sm" data-act="kasePkg" data-key="' + esc(r.code) + '" style="margin-left:6px">详情</button>';
      } }
    ]
  });

  PAGE.kaseTickets = {
    title: '检票数据',
    desc: '票级同步数据：一张票一条，字段与三方接口台账一致。票码状态变更后先自动同步，失败按设置重试，仍失败需手动同步。',
    render: function () {
      return pageHead(this.title, this.desc) +
        panel(kaseFilterBar() +
          '<div class="inline-note" style="margin:10px 14px">项目名称：新年音乐会　场次：SE-012 12-20 19:30　场馆：大剧场-主厅</div>' +
          '<div id="kaseWrap" class="kase-table" style="padding:0 14px">' + table(KASE_COLS, M.kaseTickets, { bodyId: 'kaseBody' }) + '</div>' +
          '<div class="table-foot" id="kaseFoot" style="padding:0 14px 12px">共 ' + M.kaseTickets.length + ' 条 · 本地 Mock 数据</div>');
    },
    mount: function () {
      var all = M.kaseTickets.slice();
      function v(id) { var e = $('#' + id); return e ? e.value.trim() : ''; }
      function apply() {
        var q = v('q').toLowerCase();
        var out = all.filter(function (r) {
          if (q) {
            var hay = [r.order, r.phone, r.tn, r.name, r.certNo].join(' ').toLowerCase();
            if (hay.indexOf(q) < 0) return false;
          }
          if (v('kf_zone') && r.zone !== v('kf_zone')) return false;
          if (v('kf_floor') && r.floor !== v('kf_floor')) return false;
          if (v('kf_row') && String(r.row).indexOf(v('kf_row')) < 0) return false;
          if (v('kf_seat') && String(r.seat).indexOf(v('kf_seat')) < 0) return false;
          if (v('kf_tstatus') && r.ticketStatus !== v('kf_tstatus')) return false;
          if (v('kf_trans') && r.transmitStatus !== v('kf_trans')) return false;
          if (v('kf_sync') && r.syncStatus !== v('kf_sync')) return false;
          return true;
        });
        $('#kaseWrap').innerHTML = table(KASE_COLS, out, { bodyId: 'kaseBody' });
        $('#kaseFoot').textContent = '共 ' + out.length + ' 条 · 本地 Mock 数据';
      }
      ['q', 'kf_row', 'kf_seat'].forEach(function (id) {
        var e = $('#' + id);
        if (e) e.addEventListener('input', apply);
      });
      ['kf_zone', 'kf_floor', 'kf_tstatus', 'kf_trans', 'kf_sync'].forEach(function (id) {
        var e = $('#' + id);
        if (e) e.addEventListener('change', apply);
      });
    }
  };

  /* ================= 导航 ================= */

  /* 系统说明 · 流程架构图：把图纸直接嵌进原型，按三组分开、统一编号，点击可看原图 */
  PAGE.guideDiagrams = {
    title: '流程架构图',
    desc: '共 6 张，按三组排列：全景 → 判定与分层 → 执行与来源。点图或「看原图」查看高清原图，图纸随口径同步更新。',
    render: function () {
      var groups = [
        {
          t: '一 · 全景', range: '图 1 – 图 2',
          d: '先看系统边界与角色分工，再看六类场景各自的计次、结算与拒绝口径。',
          items: [
            ['检票中台-整体架构图.png', '整体架构图', '三列：演职旁路 / 票主线 / 普通过机旁路，汇入统一事件源。票主线含事项、入口规则、策略（时间窗 · 校验强度 · 账号范围）与执行通道（手机端 / 入口设备）。'],
            ['检票中台-场景全景图.png', '场景全景图', '票与观众、检票账号与执行通道、演职、普通过机、三方闸机、数据回流六块，标出每类身份的计次、结算与拒绝口径。']
          ]
        },
        {
          t: '二 · 判定与分层', range: '图 3 – 图 4',
          d: '判定链是主干；分层图说明每个字段与判定分别落在哪一层，改配置时先定位层。',
          items: [
            ['检票中台-三层判定链.png', '三层判定链（七步执行）', '七步与刷证模拟一致：身份 → 事项 → 入口规则 → 策略 → 账号 → 时间窗 → 票种与次数结算。三层收敛，规则不叠加。'],
            ['检票中台-分层架构图.png', '分层架构图', '接入与基础数据、检票配置、执行与数据三层，看清每个字段与判定分别落在哪一层。']
          ]
        },
        {
          t: '三 · 执行与来源', range: '图 5 – 图 6',
          d: '一次刷证如何走过服务；最后一张是飞书原始画板的导出预览，口径与场景全景图一致。',
          items: [
            ['刷证到结算-时序图.png', '刷证到结算时序图', '持证人 → 设备 → 检票服务 → 事项 · 规则 · 策略 → 记录与结算五条生命线，含账号校验与三方闸机回传。'],
            ['飞书画板-SVG版预览.jpg', '飞书画板 · 场景图', '飞书文档中原生画板的导出预览，可在画板里直接继续编辑，导出图与本页面同源。']
          ]
        }
      ];
      var no = 0;
      var card = function (it) {
        no += 1;
        var src = encodeURI('assets/diagrams/' + it[0]);
        return '<figure style="margin:0;display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden">' +
          '<div style="display:flex;align-items:center;gap:8px;padding:10px 12px;background:#FCFCFD;border-bottom:1px solid var(--line)">' +
          '<span style="flex:none;font-size:11px;font-weight:600;color:var(--brand);background:#E9F5EF;border-radius:999px;padding:2px 8px">图 ' + no + ' / 6</span>' +
          '<b style="font-size:13px">' + esc(it[1]) + '</b>' +
          '<a href="' + src + '" target="_blank" rel="noopener" style="margin-left:auto;font-size:12px;color:var(--brand);text-decoration:none;white-space:nowrap">看原图 ↗</a>' +
          '</div>' +
          '<a href="' + src + '" target="_blank" rel="noopener" style="display:block;padding:12px;background:#F8FAFC">' +
          '<img src="' + src + '" alt="' + esc(it[1]) + '" style="display:block;width:100%;height:auto;border:1px solid var(--line);border-radius:8px;background:#fff"></a>' +
          '<figcaption style="padding:10px 12px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;line-height:1.65">' + esc(it[2]) + '</figcaption>' +
          '</figure>';
      };
      return pageHead(this.title, this.desc) +
        groups.map(function (g) {
          return panel('<div class="panel-body">' +
            '<div style="font-size:12px;color:var(--muted);line-height:1.7;margin-bottom:14px">' + esc(g.d) + '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:22px">' +
            g.items.map(card).join('') + '</div></div>',
            '<h2>' + esc(g.t) + '</h2><span class="sect-src">' + esc(g.range) + '</span>');
        }).join('') +
        panel('<div class="panel-body"><div class="inline-note">图片为 2 倍高清图，文件同时放在仓库的 <span class="mono">diagrams/</span> 目录下；若这里只看到空白，说明图片还没同步到本目录的 assets/diagrams。</div></div>',
          '<h2>说明</h2><span class="sect-src">共 6 张 · 三组</span>');
    },
    mount: function () {}
  };

  /* 用户场景 · 校验说明：把刷证模拟每一步在验什么、怎么构造场景写成页面，和模拟页并排 */
  PAGE.scenarioDoc = {
    title: '校验说明',
    desc: '刷证模拟固定 7 步，任一步拒绝即终止。前 3 步收敛「事项 → 入口规则 → 策略」，后 4 步做账号、时间窗、票种与次数结算。本页只解释判据，操作请去「刷证模拟」。',
    render: function () {
      var opts = [
        ['票号', '决定票种、场次与已核销次数', '检票过机明细里的票'],
        ['入口', '决定命中哪条入口规则', '入口管理里启用的入口'],
        ['检票账号', '决定手机端能否检（第 5 步）', '检票账号列表'],
        ['刷证时间', '决定时间窗校验（第 6 步）', '手动选择，默认开演时间']
      ];
      var steps = [
        ['1', '身份判定', '凭证能否识别出对象', '票码 → 票；身份证 / RFID → 演职人员或普通过机；同时命中票与演职档案 → 双重身份待选择', '凭证无法识别、票号不存在、演职档案已过有效期', '正常票码 / 不存在的票号 / 演职身份证 / 演职 RFID'],
        ['2', '事项匹配', '这张票归哪个检票事项', '场次型事项优先；该场次没有场次型事项时，回落同项目的项目级事项', '该场次与项目都没有检票事项', 'SE-012（场次事项）/ SE-014（项目级兜底）/ 未配事项场次'],
        ['3', '入口规则', '这个入口是否服务这张票', '按入口找规则；同一入口可多条，先命中「限定票种且含本票种」，再命中「不限票种」', '该入口没有配置规则', '东入口（不限票种）/ 贵宾入口（限定 VIP+套票）/ 未配规则入口'],
        ['4', '策略解析', '用哪套时间窗、校验强度、账号范围', '规则显式指定的策略优先；未指定回落全局策略（全局不判账号）', '策略不存在或已停用', 'S-004（限定账号）/ 未指定走全局'],
        ['5', '账号校验', '当前登录账号能不能检这个场次（仅手机端）', '不限账号放行；限定账号须在名单内；入口设备与三方闸机不判账号', '账号不在名单内；限定账号但 0 个勾选', '张强（在名单）/ 陈岩（不在名单）'],
        ['6', '时间窗校验', '当前时间是否在可检窗口内', '场次开演时间 ± 策略的开始前 / 开始后分钟数', '早于窗口开始或晚于窗口结束', '开演前 30 分钟 / 开演时刻 / 散场后'],
        ['7', '票种与次数结算', '票种口径、次数上限与是否计费', '① 事项票种名单 → ② 入口票种名单 → ③ 票种放行次数 → ④ 入口可检总次数 → ⑤ 结算口径（一场只结算一次）', '任一不通过即拒绝；次数按票 + 场 + 入口合计，不按设备', 'VIP 配置 2 次，进出各一次后第三次被拦']
      ];
      var cases = [
        ['正常放行', 'T-88020 标准票', '东入口', '张强', '通过，写入结算', '全部通过'],
        ['票种不在事项名单', 'T-88301 普通票', '西入口', '刘敏', '拒绝', '第 7 步 · 事项票种名单'],
        ['票种不在入口名单', 'T-88030 学生票', '贵宾入口', '李敏', '拒绝', '第 7 步 · 入口票种名单'],
        ['账号不可检', 'T-88021 普通票', '东入口', '陈岩', '拒绝', '第 5 步 · 账号不在名单'],
        ['入口次数用尽', 'T-88012 VIP（已 2 次）', '东入口', '张强', '拒绝', '第 7 步 · 次数上限'],
        ['项目级兜底', 'T-88201 普通票（SE-014）', '东入口', '张强', '拒绝', '第 7 步 · 项目级事项票种名单'],
        ['未配事项', '未配事项场次的票', '任意', '任意', '拒绝', '第 2 步 · 无事项']
      ];
      return pageHead(this.title, this.desc) +
        panel('<div class="panel-body"><div class="table-wrap"><table class="data"><thead><tr><th>选项</th><th>作用</th><th>取值来源</th></tr></thead><tbody>' +
          opts.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>', '<h2>可选参数</h2><span class="sect-src">刷证模拟顶部四个下拉</span>') +
        panel('<div class="panel-body"><div class="table-wrap"><table class="data"><thead><tr><th>步骤</th><th>名称</th><th>在验证什么</th><th>判据</th><th>拒绝条件</th><th>可选场景</th></tr></thead><tbody>' +
          steps.map(function (r) {
            return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td>' +
              '<td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td><td>' + esc(r[5]) + '</td></tr>';
          }).join('') + '</tbody></table></div></div>', '<h2>七步校验</h2><span class="sect-src">任一层拒绝即终止，不再往下走</span>') +
        panel('<div class="panel-body"><div class="inline-note">下表的票与账号都来自当前演示数据，直接在「刷证模拟」里按这四列选择即可复现。</div>' +
          '<div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>场景</th><th>选票</th><th>入口</th><th>账号</th><th>预期结果</th><th>卡在哪一步</th></tr></thead><tbody>' +
          cases.map(function (r) {
            return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td>' +
              '<td>' + esc(r[4]) + '</td><td>' + esc(r[5]) + '</td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<a class="btn btn-sm btn-primary" href="#/simulate" style="margin-top:12px">去刷证模拟</a></div>',
          '<h2>可复现用例</h2><span class="sect-src">基于当前演示数据</span>');
    },
    mount: function () {}
  };

  var NAV = [
    { group: '系统说明', items: [{ k: 'guideDiagrams', t: '流程架构图' }, { k: 'simulate', t: '刷证模拟' }, { k: 'scenarioDoc', t: '校验说明' }] },
    { group: '设备管理', items: [{ k: 'devices', t: '设备列表' }, { k: 'firmware', t: '版本管理' }] },
    { group: '入口管理', items: [{ k: 'entrances', t: '入口列表' }] },
    { group: '检票事项管理', items: [{ k: 'objects', t: '事项列表' }, { k: 'objectCheck', t: '编辑检票事项', hide: true }] },
    { group: '检票基础信息', subs: [
      { group: '检票信息', items: [{ k: 'sources', t: '接入机构' }, { k: 'projects', t: '项目列表' }, { k: 'sessions', t: '场次列表' }, { k: 'ticketTypes', t: '票种列表' }] },
      { group: '检票策略', items: [{ k: 'strategies', t: '策略列表' }, { k: 'accounts', t: '检票账号列表' }] },
      { group: '检票数据', items: [{ k: 'records', t: '设备通过记录' }, { k: 'checkDetails', t: '检票过机明细' }] }
    ] },
    { group: '三方闸机检票', subs: [
      { group: '凯斯检票', items: [{ k: 'kasePackages', t: '凯斯检票包' }, { k: 'kaseTickets', t: '检票数据' }] }
    ] },
    { group: '演职人员管理', items: [{ k: 'staffCompanies', t: '演职公司列表' }, { k: 'certLevels', t: '证件级别管理' }, { k: 'staff', t: '演职人员列表' }, { k: 'staffRecords', t: '演职人员过机明细' }] },
    { group: '普通过机管理', items: [{ k: 'passThrough', t: '普通过机规则' }, { k: 'ptRecords', t: '普通过机明细' }] },
    { group: '数据报表', items: [{ k: 'checkStats', t: '检票统计' }, { k: 'settleReport', t: '结算报表' }] }
  ];

  /* 把一级 / 二级结构拍平，供面包屑与高亮使用；path 形如「检票基础信息 / 检票数据」 */
  function navFlat() {
    var out = [];
    NAV.forEach(function (g) {
      if (g.subs) {
        g.subs.forEach(function (s) {
          s.items.forEach(function (it) { out.push({ k: it.k, t: it.t, path: g.group + ' / ' + s.group }); });
        });
      } else {
        g.items.forEach(function (it) { out.push({ k: it.k, t: it.t, path: g.group }); });
      }
    });
    return out;
  }

  function findGroup(key) {
    var hit = navFlat().filter(function (x) { return x.k === key; })[0];
    return hit ? hit.path : '';
  }

  function navAnchor(it) {
    return '<a class="nav-item" data-page="' + it.k + '" href="#/' + it.k + '">' +
      '<span class="lbl">' + esc(it.t) + '</span></a>';
  }

  function buildNav() {
    $('#nav').innerHTML = NAV.map(function (g) {
      var head = '<div class="nav-label">' + esc(g.group) + '</div>';
      var visible = function (list) { return list.filter(function (it) { return !it.hide; }); };
      if (g.subs) {
        return '<div class="nav-group">' + head + g.subs.map(function (s) {
          return '<div class="nav-sub"><div class="nav-sub-label">' + esc(s.group) + '</div>' +
            visible(s.items).map(navAnchor).join('') + '</div>';
        }).join('') + '</div>';
      }
      return '<div class="nav-group">' + head + visible(g.items).map(navAnchor).join('') + '</div>';
    }).join('');
  }

  function setActive(key) {
    $$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.dataset.page === key);
    });
    var def = PAGE[key];
    $('#crumbs').innerHTML = '<span>' + esc(findGroup(key)) + '</span><span class="sep">/</span><b>' +
      esc(def ? def.title : '') + '</b>';
  }

  /* ================= 路由 ================= */

  function route() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    var qi = raw.indexOf('?');
    var key = qi >= 0 ? raw.slice(0, qi) : raw;
    var qs = qi >= 0 ? raw.slice(qi + 1) : '';
    if (!key) key = 'devices';
    var def = PAGE[key];
    if (!def) { location.hash = '#/devices'; return; }
    closeDrawer();
    $('#content').innerHTML = def.render();
    setActive(key);
    if (def.mount) def.mount(qs);
    $('#content').scrollTop = 0;
  }

  /* ================= 事件 ================= */

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;

    if (e.target.closest('#modalClose')) { closeModal(); return; }
    if (e.target.id === 'modalMask') { closeModal(); return; }

    var sw = e.target.closest('[data-switch]');
    if (sw) { sw.classList.toggle('on'); return; }

    var up = e.target.closest('[data-upload]');
    if (up) { toast('原型演示：文件选择未接入'); return; }

    var act = e.target.closest('[data-act]');
    if (act) {
      e.preventDefault();
      e.stopPropagation();
      var a = act.dataset.act;
      if (a === 'add') {
        if (act.dataset.form === 'entrance') newEntrance();
        else if (act.dataset.form === 'passThrough') newPassThrough();
        else if (act.dataset.form === 'object') {
          location.hash = '#/objectCheck'; route();
        }
        else if (act.dataset.form) openForm(act.dataset.form);
        else toast('原型演示：新增表单未定义');
      } else if (a === 'editEntrance') {
        editEntrance(act.dataset.key);
      } else if (a === 'editPassThrough') {
        editPassThrough(act.dataset.key);
      } else if (a === 'editStrategy') {
        editStrategy(act.dataset.id);
      } else if (a === 'modal-ok') {
        if (formKey && validateForm().length) { toast(validateForm()[0]); return; }
        var fn = modalAction;
        closeModal();
        if (fn) fn();
        else toast('已提交（Mock，不落库）');
      } else if (a === 'modal-cancel') {
        closeModal();
      } else if (a === 'save') {
        toast('已保存（Mock，不落库）');
      } else if (a === 'compile') {
        var pk = $('#objPick');
        var co = pk ? M.objects.filter(function (x) { return x.code === pk.value; })[0] : null;
        if (co && (co.type === '场次' || co.type === '项目')) {
          var cse = co.session ? M.sessions.filter(function (x) { return x.code === co.session; })[0] : null;
          if (cse && cse.syncStatus === '待处理') {
            toast('场次 ' + cse.code + ' 的票数据尚未处理，请先到场次列表执行批量处理');
            return;
          }
          if (!(co.rules || []).length) {
            toast('该对象还没有入口规则，编译后没有可下发的通行点');
            return;
          }
        }
        if (co && (co.type === '演职人员' || co.type === '普通过机') && !entArr(co.entrance).length) {
          toast('该事项还没有通行入口，编译后没有可下发的过机点');
          return;
        }
        if (co) { co.status = '已编译'; co.updated = nowStr(); }
        toast('执行包已重新编译');
        route();
      } else if (a === 'cancel') {
        toast('已取消');
      } else if (a === 'bind') {
        toast('原型演示：设备穿梭框未接入');
      } else if (a === 'sync') {
        batchSync();
      } else if (a === 'ticketUrl') {
        if (MONITOR_URL) window.open(MONITOR_URL, '_blank');
        else toast('入场监测 URL 未配置：请在 app.js 顶部 MONITOR_URL 填入大屏地址');
      } else if (a === 'manualCheck') {
        manualCheck();
      } else if (a === 'editRules') {
        var pk = $('#objPick');
        var po = pk ? M.objects.filter(function (x) { return x.code === pk.value; })[0]
          : M.objects.filter(function (x) { return x.code === objPickCode; })[0];
        if (!po) { toast('请先选择检票事项'); }
        else if (po.type === '场次' || po.type === '项目') openRulesEditor(po.code);
        else if (po.type === '演职人员' || po.type === '普通过机') openEntRulesEditor(po.code);
        else toast('该类型暂不支持配置入口');
      } else if (a === 'ruleAdd') {
        syncRuleDraft();
        ruleDraft.push({ entrance: M.entrances[0].code, round: '', strategy: '', limit: 1, count: true, settle: true });
        paintRules();
      } else if (a === 'ruleDel') {
        syncRuleDraft();
        ruleDraft.splice(+act.dataset.i, 1);
        paintRules();
      } else if (a === 'delVer') {
        for (var fv = M.firmware.length - 1; fv >= 0; fv--) {
          if (M.firmware[fv].ver === act.dataset.key) M.firmware.splice(fv, 1);
        }
        toast('已删除版本 ' + act.dataset.key);
        closeDrawer(); route();
      } else if (a === 'toggleDev') {
        var dv = null;
        M.devices.forEach(function (d) { if (d.code === act.dataset.key) dv = d; });
        if (dv) {
          dv.status = dv.status === '开通' ? '未开通' : '开通';
          toast(dv.name + ' 已' + (dv.status === '开通' ? '开通' : '关闭'));
          closeDrawer(); route();
        }
      } else if (a === 'toggleSource') {
        var src = M.sources.filter(function (s) { return s.code === act.dataset.key; })[0];
        if (src) {
          src.status = src.status === '启用' ? '停用' : '启用';
          toast(src.name + ' 已' + src.status);
          closeDrawer(); route();
        }
      } else if (a === 'toggleEntrance') {
        var en = M.entrances.filter(function (e) { return e.code === act.dataset.key; })[0];
        if (en) {
          en.status = en.status === '启用' ? '停用' : '启用';
          toast(en.name + ' 已' + en.status);
          closeDrawer(); route();
        }
      } else if (a === 'toggleCompany') {
        var cp = M.staffCompanies.filter(function (c) { return c.code === act.dataset.key; })[0];
        if (cp) {
          cp.status = cp.status === '启用' ? '停用' : '启用';
          toast(cp.name + ' 已' + cp.status);
          closeDrawer(); route();
        }
      } else if (a === 'toggleStrategy') {
        var stg = M.strategies.filter(function (s) { return s.id === act.dataset.key; })[0];
        if (stg) {
          stg.status = stg.status === '启用' ? '停用' : '启用';
          toast(stg.name + ' 已' + stg.status);
          closeDrawer(); route();
        }
      } else if (a === 'togglePassThrough') {
        var pt = M.passThrough.filter(function (p) { return p.code === act.dataset.key; })[0];
        if (pt) {
          pt.status = pt.status === '启用' ? '停用' : '启用';
          toast(pt.name + ' 已' + pt.status);
          closeDrawer(); route();
        }
      } else if (a === 'delDev') {
        var boundTo = entranceOf(act.dataset.key);
        if (boundTo !== '—') { toast('设备已绑定入口「' + boundTo + '」，请先到入口侧解绑后再删除'); return; }
        for (var dd = M.devices.length - 1; dd >= 0; dd--) {
          if (M.devices[dd].code === act.dataset.key) M.devices.splice(dd, 1);
        }
        toast('已删除设备 ' + act.dataset.key);
        closeDrawer(); route();
      } else if (a === 'delEnt') {
        var ec = act.dataset.key;
        var useN = entranceInUse(ec);
        if (useN > 0) { toast('该入口被 ' + useN + ' 个对象引用，请先解除对象关联再删除'); return; }
        for (var ei = M.entrances.length - 1; ei >= 0; ei--) {
          if (M.entrances[ei].code === ec) M.entrances.splice(ei, 1);
        }
        toast('已删除入口 ' + ec + '（关联设备已自动解绑）');
        closeDrawer(); route();
      } else if (a === 'delStrategy') {
        var sid = act.dataset.id;
        var st = M.strategies.filter(function (x) { return x.id === sid; })[0];
        if (!st) return;
        if (st.scope === '全局') { toast('全局策略是兜底策略，不可删除'); return; }
        if (strategyRefs(st.id).total) { toast('该策略正被 ' + strategyRefs(st.id).total + ' 条入口规则引用，先解除引用再删'); return; }
        for (var di = M.strategies.length - 1; di >= 0; di--) {
          if (M.strategies[di].id === sid) M.strategies.splice(di, 1);
        }
        toast('已删除策略 ' + sid);
        closeDrawer(); route();
      } else if (a === 'toggleAccount') {
        var accKey = act.dataset.key;
        var acc = M.checkAccounts.filter(function (x) { return x.account === accKey; })[0];
        if (!acc) return;
        acc.status = acc.status === '启用' ? '停用' : '启用';
        toast('账号 ' + acc.account + ' 已' + acc.status + (acc.status === '停用' ? '，将无法登录检票端' : ''));
        route(); closeDrawer();
      } else if (a === 'export') {
        toast('已导出当前筛选结果（Mock）');
      } else if (a === 'pushVendor') {
        var pScope = act.dataset.scope, pKey = act.dataset.key;
        var pLabel = pScope === 'project' ? '项目「' + pKey + '」下全部场次' : '场次「' + pKey + '」';
        openForm('vendorPush', '推送三方闸机', function () {
          var vd = rv('f_vendor') || '凯斯';
          var ss = pScope === 'project'
            ? M.sessions.filter(function (s) { return s.project === pKey; })
            : M.sessions.filter(function (s) { return s.code === pKey; });
          var n = 0;
          ss.forEach(function (se) {
            var kp = M.kasePackages.filter(function (x) { return x.session === se.code; })[0];
            if (kp) {
              kp.tickets = se.tickets; kp.pushed = se.tickets; kp.status = '已推送';
              kp.op = 'Allochen | 陈岩'; kp.opTime = nowStr();
            } else {
              M.kasePackages.push({
                code: 'KP-' + String(M.kasePackages.length + 1).padStart(3, '0'),
                project: se.project, session: se.code, name: se.name, showTime: '2026-' + se.name,
                hall: se.hall, tickets: se.tickets, pushed: se.tickets,
                api: 'https://kase.poly.cn/api/ticket', op: 'Allochen | 陈岩', opTime: nowStr(), status: '已推送'
              });
            }
            n++;
          });
          closeDrawer();
          toast('已推送 ' + n + ' 个场次到' + vd);
          route();
        }, { note: '推送范围：' + pLabel + '。按场次生成检票包（项目 + 场次 + 票张数据），已存在的包按最新票数覆盖。' });
      } else if (a === 'kaseBack') {
        var kb = M.kaseTickets.filter(function (x) { return x.code === act.dataset.key; })[0];
        if (!kb) return;
        var kcd = M.checkDetails.filter(function (x) { return x.tn === kb.tn; })[0];
        if (!kcd) { toast('该票在检票过机明细中没有票面，需先由票务系统推送票面'); return; }
        var kobj = M.objects.filter(function (o) { return o.type === '场次' && o.session === kcd.session; })[0] ||
          M.objects.filter(function (o) { return o.type === '项目' && o.project === kcd.project; })[0];
        var krule = kobj && kobj.rules ? kobj.rules[0] : null;
        var kdup = M.records.filter(function (x) {
          return x.cred === kb.tn && x.identity === '票' && x.result === '通过';
        }).length;
        var ktime = nowStr();
        M.records.push({
          id: 'R-' + (1000 + M.records.length + 1), time: ktime, device: 'GT-A02', entrance: '东入口',
          credType: '票码', cred: kb.tn, identity: '票', object: kobj ? kobj.code : '—',
          round: krule ? krule.round : '首次入场', result: '通过', settle: '—', operator: '系统回传'
        });
        kb.ticketStatus = '已使用'; kb.transmitStatus = '已检票'; kb.syncStatus = '已同步';
        kb.checkTime = ktime; kb.device = '一层东侧闸机 2'; kb.gate = '东入口';
        var kdedupe = !!(krule && krule.vendorMode === '三方闸机按厂商去重只记1次');
        var kvendor = krule ? (krule.vendorMode || '三方闸机不计入') : '三方闸机不计入';
        toast(kdedupe && kdup
          ? '已回传：明细已更新；三方厂商按厂商去重，本厂商已有通过记录不再计次'
          : kvendor === '不计入'
            ? '已回传：明细已更新；该入口三方厂商不计次'
            : '已回传：检票过机明细与设备通过记录已更新');
        route();
      } else if (a === 'kasePkg') {
        var kp = M.kasePackages.filter(function (x) { return x.code === act.dataset.key; })[0];
        if (kp) {
          openDrawer(kp.project + ' · ' + kp.name, kp.code,
            kv([['项目', kp.project], ['场次', kp.session + ' · ' + kp.name], ['演出时间', kp.showTime, 'mono'],
              ['演出场馆', kp.hall], ['票数', kp.tickets + ' 张'], ['已推送', kp.pushed + ' 张'],
              ['推送状态', kp.status], ['接口地址', kp.api, 'mono'], ['操作人', kp.op], ['操作时间', kp.opTime, 'mono']]) +
            '<div class="inline-note" style="margin-top:12px">检票包一次推送项目、场次与票张数据，闸机离线也能验票。同一厂商的多台闸机在同一张票上只记 1 次检票次数，回传结果进「检票数据」。</div>');
        }
      } else if (a === 'kasePushAll' || a === 'kasePush') {
        toast('已推送至凯斯闸机（Mock）');
      } else if (a === 'kaseSync') {
        toast('已手动同步（Mock）');
      } else if (a === 'kaseSyncSet') {
        openForm('kaseSyncSet', '自动同步设置', function () { toast('已保存自动同步设置'); },
          { data: { interval: '2', maxTimes: '3' }, note: '票码状态变更后，首先进行自动同步。' });
      } else if (a === 'batchOn' || a === 'batchOff') {
        var ks = selectedKeys();
        if (!ks.length) { toast('请先勾选人员'); return; }
        var v = a === 'batchOn' ? '开通' : '关闭';
        M.staff.forEach(function (s) { if (ks.indexOf(s.code) >= 0) s.status = v; });
        toast('已批量' + v + ' ' + ks.length + ' 人');
        route();
      } else if (a === 'batchDel') {
        var kd = selectedKeys();
        if (!kd.length) { toast('请先勾选人员'); return; }
        for (var i = M.staff.length - 1; i >= 0; i--) {
          if (kd.indexOf(M.staff[i].code) >= 0) M.staff.splice(i, 1);
        }
        toast('已删除 ' + kd.length + ' 人');
        route();
      } else if (a === 'batchConfig') {
        var kc = selectedKeys();
        if (!kc.length) { toast('请先勾选人员'); return; }
        openForm('batchConfig', '批量配置（已选 ' + kc.length + ' 人）', function () {
          var lv = iv('f_certLevel');
          var stv = iv('f_strength');
          var w = dtPair('valid');
          var n = 0;
          M.staff.forEach(function (s) {
            if (kc.indexOf(s.code) < 0) return;
            if (lv && lv !== '不修改') s.certLevel = lv;
            if (stv && stv !== '不修改') s.staffVerify = { strength: stv };
            if (w.from && w.to) { s.validFrom = w.from; s.validTo = w.to; }
            n++;
          });
          toast('已批量配置 ' + n + ' 人');
          route();
        }, { note: '批量配置保存后会覆盖所选人员的原有数据内容，请谨慎操作。' });
      } else if (a === 'rejudge') {
        var id = act.dataset.id, to = act.dataset.to;
        var rec = M.records.filter(function (x) { return x.id === id; })[0];
        if (rec) {
          rec.identity = to;
          rec.result = '通过';
          if (to === '票' && rec.settle === '—') rec.settle = 'ST-补-' + id.slice(2);
          if (to !== '票') rec.settle = '—';
        }
        closeDrawer();
        toast('已改判为「' + to + '」并同步结算');
        route();
      }
      return;
    }

    if (e.target.closest('#drawerClose') || e.target.id === 'mask') closeDrawer();
  });

  document.addEventListener('change', function (e) {
    var input = e.target;
    if (input && input.type === 'radio') {
      var seg = input.closest('.seg');
      if (seg) {
        Array.prototype.forEach.call(seg.children, function (l) { l.classList.remove('on'); });
        if (input.parentElement) input.parentElement.classList.add('on');
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#modalMask').hidden) closeModal();
    else closeDrawer();
  });

  $('#btnSync').addEventListener('click', function () {
    toast('已刷新执行包（Mock）');
  });

  /* ================= 启动 ================= */

  buildNav();
  window.addEventListener('hashchange', route);
  route();
})();
