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
    '同步中': 'warn', '已同步': 'ok', '同步失败': 'danger', '售票': 'brand', '已退票': 'muted',
    '首场': 'brand', '常规场': 'muted', '下午场': 'muted', '加场': 'warn', '儿童场': 'warn'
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
      tr.addEventListener('click', function (e) {
        /* 行内按钮自己处理，别顺带打开详情抽屉 */
        if (e.target && e.target.closest && e.target.closest('[data-act]')) return;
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

  /* ================= 账号关联判定 ================= */

  function accNames(list) {
    return (list || []).map(function (c) {
      var a = M.checkAccounts.filter(function (x) { return x.account === c; })[0];
      return a ? a.name : c;
    });
  }
  /* 反查：哪些检票规则在自己的策略里勾选了这个账号（只统计限定账号模式） */
  function accObjects(code) {
    var out = [];
    M.rules.forEach(function (r) {
      var st = r.kind === '检票' ? r.strategy : null;
      if (st && st.accMode === '限定账号' && (st.accounts || []).indexOf(code) >= 0 && out.indexOf(r.code) < 0) out.push(r.code);
    });
    return out;
  }

  /* ================= 规则与设备归属 ================= */

  /* 设备能验什么由 link 决定，规则类型必须与之一致 */
  /* 设备能验什么由 link 决定：混合设备（验票+演职人员）只归「混合通道」的检票规则，
     演职规则只能选纯演职设备，过机规则只能选纯过机设备，保证一台设备只有一条规则、一个用途 */
  function ruleKindsForDevice(d) {
    var k = [];
    if (d.link === '仅验票' || d.link === '验票+演职人员') k.push('检票');
    if (d.link === '仅演职人员') k.push('演职');
    if (d.link === '仅过机') k.push('过机');
    return k;
  }
  /* 设备所属规则：设备侧不存规则编号，一律从 rule.devices 反查，保证「一台设备只能被一条规则选中」 */
  function ruleOfDevice(code) {
    return M.rules.filter(function (r) { return (r.devices || []).indexOf(code) >= 0; })[0] || null;
  }
  function ruleDevices(r) {
    return (r.devices || []).map(function (c) {
      return M.devices.filter(function (d) { return d.code === c; })[0];
    }).filter(Boolean);
  }
  function ruleByCode(code) {
    return M.rules.filter(function (r) { return r.code === code; })[0] || null;
  }
  function rulesOf(kind) {
    return M.rules.filter(function (r) { return r.kind === kind; });
  }
  function ptName(code) {
    var p = M.passThrough.filter(function (x) { return x.code === code; })[0];
    return p ? p.name : code;
  }
  function ruleTicketsText(r) {
    if (r.ticketMode !== '限定') return '不限票种';
    var list = r.tickets || [];
    if (!list.length) return '<span style="color:#B54708">限定但 0 个勾选（任何票种都检不了）</span>';
    return list.map(function (t) { return ttLabel(t.tt) + ' ' + t.times + ' 次'; }).join(' / ');
  }

  /* ================= 表单取值 ================= */
  function rv(name) { return (document.querySelector('input[name="' + name + '"]:checked') || {}).value; }
  function iv(id) { var e = $('#' + id); return e ? e.value : ''; }

  /* ================= 普通过机表单（回填 + 落库） ================= */
  function dtPair(field) {
    var box = document.querySelector('[data-field="' + field + '"]');
    if (!box) return { from: '', to: '' };
    var ins = box.querySelectorAll('input');
    return { from: dtOut(ins[0] ? ins[0].value : ''), to: dtOut(ins[1] ? ins[1].value : '') };
  }
  function collectPassThroughForm() {
    var w = dtPair('pt_valid');
    var hasCred = rv('pt_hasCred') !== '无凭证';
    var list = [];
    if (hasCred) {
      PT_CREDS.forEach(function (c) {
        var cb = document.querySelector('#pt_cred_' + PT_CREDS.indexOf(c));
        if (!cb || !cb.checked) return;
        list.push({ cred: c, check: c === '其他证件' ? '仅验证' : (iv('pt_chk_' + PT_CREDS.indexOf(c)) || '仅验证') });
      });
    }
    return {
      name: iv('pt_name').trim(),
      target: iv('pt_target').trim(),
      hasCred: hasCred,
      credChecks: list,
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
    if (p) openPtForm(p.code);
  }
  function newPassThrough() { openPtForm(''); }

  /* 过机模式弹窗：先选有 / 无凭证，有凭证再逐个选受理凭证与各自的校验强度 */
  var PT_CREDS = ['身份证', '票码', 'RFID', '临时二维码', '其他证件'];
  function ptChecks(r) {
    if (r.credChecks) return r.credChecks;
    return r.credType && r.credType !== '无凭证' ? [{ cred: r.credType, check: r.checkType || '仅验证' }] : [];
  }
  function ptHasCred(r) { return r.hasCred !== false && ptChecks(r).length > 0; }
  function ptCredText(r) {
    if (!ptHasCred(r)) return '无凭证';
    return ptChecks(r).map(function (c) { return c.cred + ' · ' + c.check; }).join(' / ');
  }
  function openPtForm(code) {
    var p = code ? M.passThrough.filter(function (x) { return x.code === code; })[0] : null;
    var cur = {};
    (p ? ptChecks(p) : []).forEach(function (c) { cur[c.cred] = c.check; });
    var hasCred = p ? ptHasCred(p) : true;
    var rows = PT_CREDS.map(function (c, i) {
      var on = !!cur[c];
      var chk = cur[c] || '仅验证';
      var onlyVerify = c === '其他证件';
      return '<label class="pt-card' + (on ? ' on' : '') + '">' +
        '<span class="pt-card-hd"><input type="checkbox" id="pt_cred_' + i + '" data-cred="' + i + '"' + (on ? ' checked' : '') + '> ' + esc(c) + '</span>' +
        (onlyVerify
          ? '<span class="pt-card-note">仅验证</span>'
          : '<select class="select" id="pt_chk_' + i + '"' + (on ? '' : ' disabled') + '>' +
            ['仅验证', '人证一致'].map(function (o) {
              return '<option' + (o === chk ? ' selected' : '') + '>' + esc(o) + '</option>';
            }).join('') + '</select>') +
        '</label>';
    }).join('');
    $('#modalTitle').textContent = p ? '编辑过机模式 · ' + p.code : '新增过机模式';
    $('#modalBody').innerHTML = '<div id="ptErr"></div><div class="form-grid">' +
      '<div class="field"><label class="req">名称</label><input class="input" id="pt_name" value="' + esc(p ? p.name : '') + '" placeholder="如 演职人员通道"></div>' +
      '<div class="field"><label class="req">适用对象</label><input class="input" id="pt_target" value="' + esc(p ? p.target : '') + '" placeholder="如 演职人员 / 舞美组"></div>' +
      '<div class="field"><label class="req">受理凭证</label><div style="display:flex;gap:16px;min-height:32px;align-items:center">' +
      ['有凭证', '无凭证'].map(function (o) {
        var checked = (o === '无凭证') ? !hasCred : hasCred;
        return '<label class="rule-chk"><input type="radio" name="pt_hasCred" value="' + esc(o) + '"' + (checked ? ' checked' : '') + '> ' + esc(o) + '</label>';
      }).join('') + '</div></div>' +
      '<div class="field" style="grid-column:1/-1" id="pt_cred_wrap"' + (hasCred ? '' : ' style="display:none"') + '>' +
      '<label>凭证与校验强度</label><div class="pt-cards">' + rows + '</div></div>' +
      '<div class="field" style="grid-column:1/-1"><label class="req">有效期</label>' +
      '<div class="date-range" data-field="pt_valid"><input class="input" type="datetime-local" value="' + esc(dtVal(p ? p.validFrom : '')) + '">' +
      '<span class="sep">~</span><input class="input" type="datetime-local" value="' + esc(dtVal(p ? p.validTo : '')) + '"></div></div>' +
      '</div>';
    $('#modalMask').hidden = false;
    /* 勾凭证 = 激活这张卡；取消勾选时校验强度下拉置灰 */
    $$('#pt_cred_wrap input[type=checkbox]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var card = cb.closest('.pt-card');
        if (card) card.classList.toggle('on', cb.checked);
        var sel = card ? card.querySelector('select') : null;
        if (sel) sel.disabled = !cb.checked;
      });
    });
    $$('input[name="pt_hasCred"]').forEach(function (x) {
      x.addEventListener('change', function () {
        var w = $('#pt_cred_wrap');
        if (w) w.style.display = x.value === '无凭证' && x.checked ? 'none' : (rv('pt_hasCred') === '无凭证' ? 'none' : '');
      });
    });
    modalAction = function () {
      var d = collectPassThroughForm();
      var errs = [];
      if (!d.name) errs.push('名称不能为空');
      if (!d.target) errs.push('适用对象不能为空');
      if (d.hasCred && !d.credChecks.length) errs.push('选了「有凭证」至少要勾选一种凭证');
      if (!d.validFrom || !d.validTo) errs.push('有效期起止都要填');
      if (d.hasCred && d.credChecks.length) {
        d.credChecks.forEach(function (c) { if (c.cred === '其他证件') c.check = '仅验证'; });
      }
      var box = $('#ptErr');
      if (box) box.innerHTML = errs.length ? alertBar('<b>校验未通过</b>　' + errs.join('；'), 'error') : '';
      if (errs.length) return;
      d.op = 'Allochen | 陈岩';
      d.opTime = nowStr();
      if (p) {
        Object.assign(p, d);
        toast('已保存过机模式 ' + p.code);
      } else {
        d.code = nextPtCode();
        d.status = '启用';
        M.passThrough.push(d);
        toast('已新增过机模式 ' + d.code);
      }
      closeModal();
      closeDrawer();
      route();
    };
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
        { k: 'identityType', l: '身份识别', t: 'radio', req: 1, opts: ['RFID', '身份证', '临时二维码'],
          hint: 'RFID：RFID 必填、证件号码选填；身份证：证件号码必填、RFID 选填；临时二维码：RFID 与证件号码都是选填，凭二维码过机' },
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
    }
  };

  /* ================= 规则摘要 ================= */

  /* 场次 / 项目抽屉里的检票规则只读摘要：配置入口只有一个，在「检票规则」页 */
  function rulesSect(list, emptyText) {
    if (!list.length) return '<div class="inline-note">' + esc(emptyText) + '</div>';
    return '<div class="table-wrap"><table class="data"><thead><tr><th>规则</th><th>覆盖范围</th>' +
      '<th>入口</th><th>策略</th><th>可检次数</th><th>可检票种</th><th>设备</th></tr></thead><tbody>' +
      list.map(function (r) {
        return '<tr><td><b class="mono">' + esc(r.code) + '</b> ' + esc(r.name) + '</td>' +
          '<td>' + esc(r.session || '项目级（覆盖本项目全部场次）') + '</td>' +
          '<td>' + esc(ruleEntName(r) + '（' + (r.entrance ? r.entrance.channelType : '—') + '）') + '</td>' +
          '<td>' + esc(ruleStrategyText(r)) + '</td>' +
          '<td>' + esc(r.limit + ' 次') + '</td>' +
          '<td>' + ruleTicketsText(r) + '</td>' +
          '<td class="mono">' + esc((r.devices || []).join(' / ') || '未关联设备') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* 场次的规则与已检数都由下游聚合，场次本身不存这两个值 */
  function sessRules(code) {
    return M.rules.filter(function (r) { return r.kind === '检票' && r.session === code; });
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
  /* 票种范围两档：不限票种 / 限定票种（限定则在名单里勾选，勾 0 个即该口径下谁都检不了） */
  function ruleTtMode(r) { return (r && r.ticketMode) || ((r && r.tickets && r.tickets.length) ? '限定' : '不限'); }
  function ttLabel(code) {
    var t = M.ticketTypes.filter(function (x) { return x.code === code; })[0];
    return t ? t.code + ' ' + t.name : code;
  }

  /* 项目下的检票规则：session 为空 = 项目级，覆盖本项目全部场次 */
  function projRules(name) {
    return M.rules.filter(function (r) { return r.kind === '检票' && r.project === name; });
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

  /* 规则里的入口：入口直接内联在检票规则上，不再有独立入口实体 */
  function ruleEntName(r) {
    return r && r.kind === '检票' && r.entrance ? r.entrance.name : '—';
  }
  /* 设备所属入口：只看检票规则，演职 / 过机规则不对应入口 */
  function entranceOf(code) {
    var r = ruleOfDevice(code);
    return r && r.kind === '检票' ? ruleEntName(r) : '—';
  }

  /* 过机模式被多少条过机规则引用 */
  function ptRules(code) {
    return M.rules.filter(function (r) { return r.kind === '过机' && r.passThrough === code; });
  }

  /* 同时验票是「连接类型」的派生值，不单独存字段：能同时验票和证，才可能并发服务多对象 */
  function multiOf(d) { return d.link === '验票+演职人员'; }

  /* 通道类型 → 应有设备：通道类型与设备连接类型一一对应，避免通道语义与设备能力错配 */
  var CHANNEL_LINK = {
    '观众通道': '仅验票',
    '演职人员通道': '仅演职人员',
    '混合通道': '验票+演职人员',
    '过机通道': '仅过机'
  };

  /* 表单联动 */
  function initFormDeps(key) {
    if (key === 'staff') {
      var rfidRow = document.querySelector('[data-field="rfid"]');
      var certRow = document.querySelector('[data-field="certNo"]');
      function syncStaff() {
        var picked = document.querySelector('input[name="f_identityType"]:checked');
        var idType = picked ? picked.value : 'RFID';
        var isRfid = idType === 'RFID';
        var isQr = idType === '临时二维码';
        /* 临时二维码：RFID 与证件号码都选填 */
        if (rfidRow) rfidRow.querySelector('label').classList.toggle('req', isRfid);
        if (certRow) certRow.querySelector('label').classList.toggle('req', !isRfid && !isQr);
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
    syncRowVals();
  }

  /* ================= 各页面 ================= */

  var PAGE = {};

  PAGE.devices = listPage({
    title: '设备列表',
    desc: '连接类型决定这台设备能验什么，也就决定它能被哪一类规则选中：能验票的进检票规则，能验证件的进演职规则，仅过机的进过机规则。一台设备在任一时刻只能被一条规则选中。',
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
      { t: '所属规则', k: 'rule', r: function (r) {
        var rl = ruleOfDevice(r.code);
        if (!rl) return '<span style="color:#B54708">未绑定</span>';
        return '<b class="mono">' + esc(rl.code) + '</b> ' + esc(rl.name) + (rl.status === '停用' ? ' ' + pill('停用') : '') +
          '<div style="color:var(--muted);font-size:11px;margin-top:2px">' + esc(RULE_META[rl.kind].title) +
          (rl.kind === '检票' ? ' · ' + esc(ruleEntName(rl)) : '') + '</div>';
      } },
      { t: '联网状态', k: 'online', r: function (r) { return pill(r.online); } },
      { t: '软件版本号', k: 'firmware', r: function (r) { return '<span class="mono">' + esc(r.firmware) + '</span>'; } },
      { t: '自动升级', k: 'autoUpgrade', r: function (r) { return r.autoUpgrade ? '开' : '关'; } },
      { t: '同时验票', k: 'multi', r: function (r) { return pill(multiOf(r) ? '是' : '否'); } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } },
      { t: '操作人', k: 'op' },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime) + '</span>'; } },
      { t: '操作', k: 'ops', r: function (r) {
        var bound = ruleOfDevice(r.code);
        return '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="add" data-form="device">编辑</button>' +
          '<button class="btn btn-sm" data-act="setDevRule" data-key="' + esc(r.code) + '">设置所属规则</button>' +
          (bound ? '' : '<button class="btn btn-sm btn-danger" data-act="delDev" data-key="' + esc(r.code) + '">删除</button>') +
          '</div>';
      } }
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
          ['联网状态', r.online], ['所属规则', devRuleText(r.code)], ['所属入口', entranceOf(r.code)], ['合作方', r.partner],
          ['百度授权码', r.baidu || '—', 'mono'],
          ['状态', r.status], ['操作人', r.op], ['操作时间', r.opTime]
        ]) +
        '<div class="inline-note" style="margin-top:14px">设备由规则单向选择：一台设备只能被一条规则选中，换规则要先从原规则里移除，或直接在这里改「所属规则」。能选哪些规则由连接类型决定。</div>' +
        '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
        '<button class="btn btn-sm" data-act="toggleDev" data-key="' + esc(r.code) + '">' +
        (r.status === '开通' ? '关闭' : '开通') + '</button>' +
        '<button class="btn btn-sm" data-act="add" data-form="device">编辑</button>' +
        '<button class="btn btn-sm btn-primary" data-act="setDevRule" data-key="' + esc(r.code) + '">设置所属规则</button>' +
        (ruleOfDevice(r.code)
          ? '<span class="inline-note">已被规则 ' + esc(ruleOfDevice(r.code).code) + ' 选用，删除前请先从规则里移除该设备</span>'
          : '<button class="btn btn-sm btn-danger" data-act="delDev" data-key="' + esc(r.code) + '">删除</button>') +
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


  /* 检票账号：手机端登录账号，权限不挂在账号上，而在检票规则的账号范围里 */
  PAGE.accounts = listPage({
    title: '检票账号列表',
    desc: '手机端检票账号与登录人，也是通过记录里的操作人。账号自身的「启用 / 停用」在本页切换：停用后不能登录检票端，但历史记录与权限配置不受影响。账号不带场次权限：能不能检某场，只看该场检票规则的账号范围——「不限账号」任何账号都能检，「限定账号」只有勾选的账号能检，限定了却一个都没勾则手机端谁都检不了、只能走入口设备；这部分在「检票规则」的编辑弹窗里配。',
    rows: M.checkAccounts,
    placeholder: '搜索账号 / 姓名',
    filters: [{ label: '状态', col: 5, options: ['启用', '停用'] }],
    cols: [
      { t: '账号', k: 'account', r: function (r) { return '<span class="mono">' + esc(r.account) + '</span>'; } },
      { t: '姓名', k: 'name' },
      { t: '所属机构', k: 'theater' },
      { t: '可登录端', k: 'client' },
      { t: '可检规则', k: 'scope', r: function (r) {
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
          ['可检规则', objs.length ? objs.join(' / ') : '未限定（除被别人限定的规则外都可检）']]) +
          '<div class="inline-note" style="margin-top:14px">账号的启用 / 停用只管能不能登录检票端；「能检哪些场次」不在账号上，去「检票规则 → 编辑规则 → 账号范围」配置：选「限定账号」再勾人，这条规则覆盖的范围就由该账号池管辖；选「不限账号」或走入口设备时不判账号。</div>' +
          '<button class="btn btn-sm" data-act="toggleAccount" data-key="' + esc(r.account) + '" style="margin-top:12px">' +
          (r.status === '启用' ? '停用该账号' : '启用该账号') + '</button>'
      };
    }
  });


  /* ================= 三类规则 ================= */

  var RULE_META = {
    '检票': { title: '检票规则', prefix: 'RC' },
    '演职': { title: '演职人员规则', prefix: 'RS' },
    '过机': { title: '过机规则', prefix: 'RP' }
  };

  function devLinkOk(d, kind) { return ruleKindsForDevice(d).indexOf(kind) >= 0; }
  /* 设备已被别的规则选中时返回那条规则：一台设备只能被一条规则选中 */
  function devOccupiedBy(code, selfCode) {
    var r = ruleOfDevice(code);
    return r && r.code !== selfCode ? r : null;
  }
  function nextRuleCode(kind) {
    var prefix = RULE_META[kind].prefix, n = 0;
    M.rules.forEach(function (r) {
      if (r.kind !== kind) return;
      var x = parseInt(String(r.code).replace(/\D/g, ''), 10);
      if (!isNaN(x)) n = Math.max(n, x);
    });
    return prefix + '-' + String(n + 1).padStart(3, '0');
  }
  /* 计次方式：单选四档，三方闸机与自有设备分开计（对齐原来的设计） */
  var COUNT_MODES = [
    '自有设备与三方闸机都计入',
    '自有设备计入，三方闸机不计入',
    '自有设备计入，三方闸机按厂商去重只记 1 次',
    '自有设备和三方闸机都不计入'
  ];
  function countText(r) { return r.countMode || COUNT_MODES[1]; }
  function countsTimes(r) { return countText(r) !== COUNT_MODES[3]; }
  function countShort(r) {
    var i = COUNT_MODES.indexOf(countText(r));
    return ['都计入', '三方不计入', '三方去重', '都不计入'][i < 0 ? 1 : i];
  }
  function devCell(r) {
    var ds = r.devices || [];
    return ds.length
      ? '<span class="mono">' + esc(ds.join(' / ')) + '</span><div style="color:var(--muted);font-size:11px;margin-top:2px">' + ds.length + ' 台</div>'
      : '<span style="color:#B54708">未关联设备</span>';
  }
  function ruleStatusCell(r) { return pill(r.status); }
  /* 操作按钮按状态给：启用只能复制 / 停用；停用后才能编辑 / 启用 / 删除。
     列表与详情抽屉共用这一套，避免两处口径不一致 */
  function ruleActions(r) {
    function b(act, label, tone) {
      return '<button class="btn btn-sm' + (tone ? ' ' + tone : '') + '" data-act="' + act + '" data-key="' +
        esc(r.code) + '">' + esc(label) + '</button>';
    }
    if (r.status !== '停用') return [b('copyRule', '复制'), b('toggleRule', '停用')];
    return [b('toggleRule', '启用'), b('editRule', '编辑'), b('copyRule', '复制'), b('delRule', '删除', 'btn-danger')];
  }
  function ruleOpsCell(r) { return '<div style="display:flex;gap:6px">' + ruleActions(r).join('') + '</div>'; }
  function ruleTimeText(s) {
    s = s || {};
    if (s.timeMode === '自定义') {
      return (s.timeFrom || '—') + ' ~ ' + (s.timeTo || '—');
    }
    return '开演前 ' + (s.before != null ? s.before : '—') + ' 分钟 / 开演后 ' +
      (s.after != null ? s.after : '—') + ' 分钟';
  }
  function ruleStrategyText(r) {
    var s = r.strategy || {};
    return ruleTimeText(s) + ' · ' + (s.level || '—');
  }
  function ruleAccText(r) {
    var s = r.strategy || {};
    if (s.accMode !== '限定账号') return '不限账号';
    var n = (s.accounts || []).length;
    return n ? '限定 ' + n + ' 个：' + accNames(s.accounts).join(' / ')
      : '限定账号但 0 个勾选（手机端不可检）';
  }
  function ruleEntranceText(r) {
    if (!r.entrance) return '—';
    var e = r.entrance;
    return e.name + '（' + e.channelType + '）· ' +
      [e.venue, e.hall, e.zone, e.floor].filter(Boolean).join(' / ');
  }

  function openRuleDrawer(r) {
    var pairs = [['规则编号', r.code, 'mono'], ['规则类型', RULE_META[r.kind].title], ['状态', r.status],
      ['最近更新', r.updated, 'mono']];
    if (r.kind === '检票') {
      pairs.push(['关联项目', r.project || '—'],
        ['覆盖范围', r.session ? r.session + '（只服务这一场）' : '项目级（覆盖本项目全部场次）'],
        ['入口', ruleEntranceText(r)],
        ['通道类型', r.entrance ? r.entrance.channelType : '—'],
        ['身份优先原则', r.entrance && r.entrance.channelType === '混合通道'
          ? (r.entrance.identityPriority || '按照提示进行选择') : '不适用（仅混合通道）'],
        ['演职侧公司', r.entrance && r.entrance.channelType === '混合通道'
          ? ((r.staffGroups || []).join(' / ') || '未配置（混合通道至少要选一家公司）') : '不适用（仅混合通道）'],
        ['空间规则', r.entrance ? [
          '排号前缀 ' + (r.entrance.rowPrefixMode === '不限' ? '不限' : r.entrance.rowPrefixMode + ' ' + (r.entrance.rowPrefixValue || '')),
          '排号后缀 ' + (r.entrance.rowSuffixMode === '不限' ? '不限' : r.entrance.rowSuffixMode + ' ' + (r.entrance.rowSuffixValue || '')),
          '座位号 ' + (r.entrance.parity || '不限')
        ].join(' · ') : '—'],
        ['入口备注', r.round || '—'],
        ['时间窗方式', r.strategy ? (r.strategy.timeMode || '自定义') : '—'],
        ['检票时间窗', ruleTimeText(r.strategy)],
        ['校验强度', r.strategy ? r.strategy.level : '—'],
        ['未绑定处理', r.strategy && r.strategy.level === '仅验票码'
          ? '不适用（仅验票码不校验证件）' : (r.strategy ? (r.strategy.unbound || '—') : '—')],
        ['命中优先级', r.strategy ? r.strategy.hitPriority : '—'],
        ['可检账号', ruleAccText(r)],
        ['可检总次数', r.limit + ' 次 · ' + countText(r)],
        ['计入结算', r.settle ? '是' : '否'],
        ['可检票种', ruleTicketsText(r)]);
    } else if (r.kind === '演职') {
      pairs.push(['关联公司', (r.companies || []).join(' / ') || '—']);
    } else {
      pairs.push(['过机模式', r.passThrough ? r.passThrough + ' ' + ptName(r.passThrough) : '—']);
    }
    pairs.push(['关联设备', (r.devices || []).length ? (r.devices || []).join(' / ') : '未关联设备']);
    openDrawer(r.name, r.code + ' · ' + RULE_META[r.kind].title, kv(pairs) +
      '<div class="inline-note" style="margin-top:14px">入口与策略都在这条规则里直接配置，不再有独立的入口列表与策略列表。设备由规则单向选择：一台设备只能被一条规则选中，要换规则须先从当前规则里移除。</div>' +
      '<div class="inline-note" style="margin-top:10px">启用中的规则只能复制或停用；停用后才能编辑与删除，避免改动在跑的配置。</div>' +
      '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' + ruleActions(r).join('') + '</div>');
  }

  /* 规则列表页：行数据每次渲染时按类型取，新增规则后立刻可见 */
  function rulePage(kind, cfg) {
    return {
      title: cfg.title,
      desc: cfg.desc,
      render: function () {
        var rows = rulesOf(kind);
        return pageHead(cfg.title, cfg.desc, cfg.headActions) +
          panel(toolbar({ placeholder: cfg.placeholder, filters: cfg.filters, actions: cfg.toolbarActions }) +
            table(cfg.cols, rows, { click: true }) +
            '<div class="table-foot">共 ' + rows.length + ' 条 · 一条规则可关联多台设备，一台设备只能被一条规则选中</div>');
      },
      mount: function (qs) {
        bindFilters();
        bindRows(rulesOf(kind), function (r) { openRuleDrawer(r); });
        if (cfg.query) cfg.query(qs || '');
      }
    };
  }

  PAGE.checkRules = rulePage('检票', {
    title: '检票规则',
    desc: '一条检票规则把入口、策略、项目或场次、票种与次数、设备全都收在一起：入口（名称 / 通道类型 / 空间规则）与策略（时间窗 / 校验强度 / 账号范围）都在规则里直接填，不再有独立的入口列表与策略列表。设备一旦被一条规则选中，就不能再被其他规则选中。',
    placeholder: '搜索规则名称 / 编号 / 入口',
    filters: [
      { label: '项目', col: 2, options: ['新年音乐会', '天鹅湖', '儿童剧 · 小王子'] },
      { label: '状态', col: 9, options: ['启用', '停用'] }
    ],
    toolbarActions: '<button class="btn btn-primary" data-act="addRule" data-kind="检票">新建检票规则</button>',
    cols: [
      { t: '规则编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '规则名称', k: 'name' },
      { t: '项目', k: 'project' },
      { t: '覆盖范围', k: 'session', r: function (r) {
        return r.session ? '<span class="mono">' + esc(r.session) + '</span>'
          : '<span class="pill pill-brand">项目级</span>';
      } },
      { t: '入口', k: 'entrance', r: function (r) {
        return esc(ruleEntName(r)) + '<div style="color:var(--muted);font-size:11px;margin-top:2px">' +
          esc(r.entrance ? r.entrance.channelType + ' · ' + (r.entrance.zone || '—') : '—') + '</div>';
      } },
      { t: '策略', k: 'strategy', r: function (r) { return esc(ruleStrategyText(r)); } },
      { t: '可检次数', k: 'limit', r: function (r) { return esc(r.limit + ' 次 · ' + countShort(r)); } },
      { t: '可检票种', k: 'tickets', r: function (r) { return ruleTicketsText(r); } },
      { t: '关联设备', k: 'devices', r: devCell },
      { t: '状态', k: 'status', r: ruleStatusCell },
      { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } },
      { t: '操作', k: 'ops', r: ruleOpsCell }
    ],
    query: function (qs) {
      var ms = /[?&]session=([^&]+)/.exec(qs);
      var mp = /[?&]project=([^&]+)/.exec(qs);
      var mn = /[?&]new=1/.test(qs);
      if (!mn) return;
      openRuleForm('检票', '', {
        project: mp ? decodeURIComponent(mp[1]) : '',
        session: ms ? decodeURIComponent(ms[1]) : ''
      });
    }
  });

  PAGE.staffRules = rulePage('演职', {
    title: '演职人员规则',
    desc: '一条演职人员规则 = 选择公司（可多选）+ 关联多台演职人员设备。公司决定哪些人员能过，设备决定从哪台机器过；人员档案上的有效期与核验强度仍然按人维护。',
    placeholder: '搜索规则名称 / 公司',
    filters: [{ label: '状态', col: 4, options: ['启用', '停用'] }],
    toolbarActions: '<button class="btn btn-primary" data-act="addRule" data-kind="演职">新建演职规则</button>',
    cols: [
      { t: '规则编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '规则名称', k: 'name' },
      { t: '关联公司', k: 'companies', r: function (r) {
        return (r.companies || []).length ? esc(r.companies.join(' / ')) : '<span style="color:#B54708">未选择公司</span>';
      } },
      { t: '关联设备', k: 'devices', r: devCell },
      { t: '状态', k: 'status', r: ruleStatusCell },
      { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } },
      { t: '操作', k: 'ops', r: ruleOpsCell }
    ]
  });

  PAGE.passRules = rulePage('过机', {
    title: '过机规则',
    desc: '一条过机规则 = 选择一个普通过机模式 + 关联多台过机设备。过机只记通行、不核销次数；一台设备只能被一条规则选中。',
    placeholder: '搜索规则名称 / 过机模式',
    filters: [{ label: '状态', col: 4, options: ['启用', '停用'] }],
    toolbarActions: '<button class="btn btn-primary" data-act="addRule" data-kind="过机">新建过机规则</button>',
    cols: [
      { t: '规则编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '规则名称', k: 'name' },
      { t: '过机模式', k: 'passThrough', r: function (r) {
        return r.passThrough ? esc(r.passThrough + ' ' + ptName(r.passThrough)) : '<span style="color:#B54708">未选择</span>';
      } },
      { t: '关联设备', k: 'devices', r: devCell },
      { t: '状态', k: 'status', r: ruleStatusCell },
      { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } },
      { t: '操作', k: 'ops', r: ruleOpsCell }
    ]
  });

  /* ================= 规则编辑弹窗 ================= */

  var RF = { kind: '检票', code: '' };

  function sessOptionsOf(project, sel) {
    var list = M.sessions.filter(function (s) { return s.project === project; });
    return '<option value=""' + (sel ? '' : ' selected') + '>不选 · 项目级（覆盖本项目全部场次）</option>' +
      list.map(function (s) {
        return '<option value="' + esc(s.code) + '"' + (s.code === sel ? ' selected' : '') + '>' +
          esc(s.code + ' ' + s.name) + '</option>';
      }).join('');
  }
  function ttPoolOf(project, session) {
    if (session) return sessTicketTypes(session);
    if (project) return projTicketTypes(project);
    return [];
  }
  function renderRkTt(picked) {
    var box = $('#rk_tt_rows');
    if (!box) return;
    var pool = ttPoolOf(iv('rk_project'), iv('rk_session'));
    if (!pool.length) {
      box.innerHTML = '<div class="inline-note">当前项目 / 场次还没有推送票种，无法限定票种；可先改回「不限票种」。</div>';
      return;
    }
    box.innerHTML = pool.map(function (t) {
      var hit = (picked || []).filter(function (x) { return x.tt === t.code; })[0];
      return '<label class="tt-chip' + (hit ? ' on' : '') + '">' +
        '<input type="checkbox" data-tt value="' + esc(t.code) + '"' + (hit ? ' checked' : '') + '>' +
        '<span class="tt-code">' + esc(t.code) + '</span>' +
        '<span class="tt-name" title="' + esc(t.name) + '">' + esc(t.name) + '</span>' +
        (t.price ? '<span class="tt-price">' + esc(t.price) + '</span>' : '') +
        '<span class="tt-times">放行 <input class="input" type="number" min="1" data-tt-times value="' +
        (hit ? hit.times : 1) + '"' + (hit ? '' : ' disabled') + ' title="该票种在本规则的放行次数"> 次</span></label>';
    }).join('');
  }
  function devPickTable(kind, picked, selfCode, channel) {
    var want = kind === '检票' && channel ? CHANNEL_LINK[channel] : '';
    var ds = M.devices.filter(function (d) {
      if (!devLinkOk(d, kind)) return false;
      return !want || d.link === want;
    });
    if (!ds.length) {
      return '<div class="inline-note">当前没有能用于' + esc(RULE_META[kind].title) + '的设备，请先到「设备列表」新增「' +
        esc(want || (kind === '检票' ? '仅验票 / 验票+演职人员' : kind === '演职' ? '仅演职人员 / 验票+演职人员' : '仅过机')) + '」设备</div>';
    }
    return '<div class="table-wrap"><table class="data"><thead><tr><th class="sel"></th><th>设备编码</th><th>终端名称</th>' +
      '<th>类型</th><th>连接类型</th><th>已被哪个规则选用</th><th>状态</th></tr></thead><tbody id="ruleDevs">' +
      ds.map(function (d) {
        var occ = devOccupiedBy(d.code, selfCode);
        var on = picked.indexOf(d.code) >= 0;
        return '<tr' + (occ ? ' style="opacity:.55"' : '') + '>' +
          '<td class="sel"><input type="checkbox" data-dev value="' + esc(d.code) + '"' +
          (on ? ' checked' : '') + (occ ? ' disabled' : '') + '></td>' +
          '<td class="mono">' + esc(d.code) + '</td><td>' + esc(d.name) + '</td><td>' + esc(d.type) + '</td>' +
          '<td>' + esc(d.link) + '</td>' +
          '<td>' + (occ ? '<span style="color:#B54708">' + esc(occ.code) + ' ' + esc(occ.name) + '</span>'
            : '<span style="color:var(--muted)">未占用</span>') + '</td>' +
          '<td>' + pill(d.status) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function paintRuleForm() {
    var kind = RF.kind;
    var r = RF.code ? ruleByCode(RF.code) : null;
    var pre = RF.pre || {};
    /* 复制时带入原规则的字段，但设备不预勾（原设备已被原规则占用，需另选） */
    var src = r || pre.rule || null;
    var picked = (r ? (r.devices || []) : (pre.devices || [])).slice();
    var name = r ? r.name : (pre.name || '');
    var html = '<div class="inline-note">' + (kind === '检票'
      ? '一条检票规则只服务一个入口：选好入口、策略与项目或场次，再勾选这条规则要下发的设备。同一入口可以有多条规则（例如首次入场与内场复检），用票种与次数区分。'
      : kind === '演职'
        ? '演职规则按公司放行：一条规则可勾多家公司，再勾选这些公司能走哪些演职人员设备。人员档案上的有效期与核验强度仍按人维护。'
        : '过机规则只选一个过机模式，再勾选这条规则下发的过机设备；过机只记通行、不核销次数。') + '</div>' +
      '<div id="ruleErr"></div>' +
      '<div class="form-grid" style="margin-top:12px">' +
      '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">基本信息</label></div>' +
      '<div class="field"><label class="req">规则名称</label><input class="input" id="rk_name" value="' + esc(name) + '" placeholder="如 东入口 · 新年音乐会 12-20"></div>';

    function radioRow(name, label, opts, cur) {
      return '<div class="field"><label>' + esc(label) + '</label><div style="display:flex;gap:14px;flex-wrap:wrap;min-height:32px;align-items:center">' +
        opts.map(function (o) {
          return '<label class="rule-chk"><input type="radio" name="' + name + '" value="' + esc(o) + '"' +
            (o === cur ? ' checked' : '') + '> ' + esc(o) + '</label>';
        }).join('') + '</div></div>';
    }

    if (kind === '检票') {
      var en = src && src.entrance ? src.entrance : {};
      var sg = src && src.strategy ? src.strategy : {};
      html += '<div class="field"><label class="req">项目</label><select class="select" id="rk_project"><option value="">请选择</option>' +
        M.projects.map(function (p) {
          return '<option value="' + esc(p.name) + '"' + (p.name === (src ? src.project : pre.project) ? ' selected' : '') + '>' + esc(p.name) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>场次</label><select class="select" id="rk_session">' +
        sessOptionsOf(src ? src.project : pre.project, src ? src.session : pre.session) + '</select></div>' +
        '<div class="field"><label>入口备注</label><input class="input" id="rk_round" value="' + esc(src ? (src.round || '') : '') + '" placeholder="仅说明用，如 首次入场"></div>' +
        '<div class="field"><label class="req">可检总次数</label><input class="input" id="rk_limit" type="number" min="1" value="' + (src ? src.limit : 1) + '"></div>' +
        '</div>' +
        '<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">入口管理</label></div>' +
        '<div class="field"><label class="req">入口名称</label><input class="input" id="rk_entName" value="' + esc(en.name || '') + '" placeholder="如 东入口"></div>' +
        radioRow('rk_channel', '通道类型', ['观众通道', '混合通道'], en.channelType || '观众通道') +
        '<div class="field" id="rk_idpri_box"' + (en.channelType === '混合通道' ? '' : ' style="display:none"') + '>' +
        '<label>身份优先原则</label><select class="select" id="rk_idpri">' +
        ['闸机优先验票', '闸机优先验证', '按照提示进行选择'].map(function (o) {
          return '<option' + (o === (en.identityPriority || '按照提示进行选择') ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>场馆</label><select class="select" id="rk_venue">' +
        M.venues.map(function (v) { return '<option' + (v === en.venue ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>厅</label><select class="select" id="rk_hall">' +
        M.halls.map(function (v) { return '<option' + (v === en.hall ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>分区</label><input class="input" id="rk_zone" value="' + esc(en.zone || '') + '" placeholder="如 A 区"></div>' +
        '<div class="field"><label>楼层</label><input class="input" id="rk_floor" value="' + esc(en.floor || '') + '" placeholder="如 1F"></div>' +
        '<div class="field"><label>排号前缀</label><div style="display:flex;gap:6px">' +
        '<select class="select" id="rk_rowPrefixMode" style="width:96px">' +
        ['不限', '包括', '不包括'].map(function (o) { return '<option' + (o === (en.rowPrefixMode || '不限') ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
        '</select><input class="input" id="rk_rowPrefixValue" value="' + esc(en.rowPrefixValue || '') + '" placeholder="如 9"></div></div>' +
        '<div class="field"><label>排号后缀</label><div style="display:flex;gap:6px">' +
        '<select class="select" id="rk_rowSuffixMode" style="width:96px">' +
        ['不限', '包括', '不包括'].map(function (o) { return '<option' + (o === (en.rowSuffixMode || '不限') ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
        '</select><input class="input" id="rk_rowSuffixValue" value="' + esc(en.rowSuffixValue || '') + '" placeholder="如 9"></div></div>' +
        radioRow('rk_parity', '座位号', ['不限', '仅单号', '仅双号'], en.parity || '不限') +
        '</div>' +
        (RF.kind === '检票' ? '<div class="form-grid" id="rk_mix_wrap" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);display:' +
          (en.channelType === '混合通道' ? 'grid' : 'none') + '">' +
          '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">混合通道 · 演职侧</label></div>' +
          '<div class="field" style="grid-column:1/-1"><label class="req">可通行公司</label><div class="chks" id="rk_mix_companies">' +
          M.staffCompanies.map(function (c) {
            var on = ((src && src.staffGroups) || []).indexOf(c.name) >= 0;
            return '<label><input type="checkbox" value="' + esc(c.name) + '"' + (on ? ' checked' : '') + '>' + esc(c.name) + '</label>';
          }).join('') + '</div></div>' +
          '</div>' : '') +
        '<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">策略管理</label></div>' +
        radioRow('rk_timeMode', '检票时间', ['跟随演出', '自定义'], sg.timeMode || '跟随演出') +
        '<div id="rk_follow_wrap" style="display:contents">' +
        '<div class="field"><label class="req">开始前（分钟）</label><input class="input" id="rk_before" type="number" min="0" value="' + (sg.before != null ? sg.before : 120) + '"></div>' +
        '<div class="field"><label class="req">开始后（分钟）</label><input class="input" id="rk_after" type="number" min="0" value="' + (sg.after != null ? sg.after : 30) + '"></div>' +
        '</div>' +
        '<div id="rk_fixed_wrap" style="display:contents">' +
        '<div class="field"><label class="req">检票开始时间</label><input class="input" type="datetime-local" id="rk_timeFrom" value="' + esc(dtVal(sg.timeFrom)) + '"></div>' +
        '<div class="field"><label class="req">检票结束时间</label><input class="input" type="datetime-local" id="rk_timeTo" value="' + esc(dtVal(sg.timeTo)) + '"></div>' +
        '</div>' +
        radioRow('rk_level', '校验强度', ['仅验票码', '票 + 身份证', '票 + 身份证 + 人脸'], sg.level || '仅验票码') +
        '<div id="rk_unbound_wrap" style="display:contents">' +
        radioRow('rk_unbound', '未绑定处理', ['允许现场绑定', '拒绝入场'], sg.unbound || '允许现场绑定') +
        '</div>' +
        radioRow('rk_hit', '命中优先级', ['最近开场优先', '最早开场优先', '按场次编号顺序', '按照提示进行选择'], sg.hitPriority || '最近开场优先') +
        '<div style="grid-column:1/-1">' + alertBar('命中优先级只在「一次刷证对上多个场次」时才起作用：仅验票码的场次票，票码已锁定场次，这一项不生效；通票或刷身份证（证件不绑场次）会同时命中多场，此时按这里的顺序取值，「按照提示进行选择」由检票员当场点选。手机、闸机、PDA 判定一致，与端无关，只是闸机与 PDA 通常已被设备所属规则锁到单一场次，冲突更少。', 'info') + '</div>' +
        '</div>' +
        '<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">票种与计次</label></div>' +
        '<div class="field"><label>计次方式</label><select class="select" id="rk_countMode">' +
        COUNT_MODES.map(function (m) {
          return '<option value="' + esc(m) + '"' + (m === ((src && src.countMode) || COUNT_MODES[1]) ? ' selected' : '') + '>' + esc(m) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label>是否计入结算</label><div style="display:flex;align-items:center;gap:10px;height:32px">' +
        '<button type="button" class="switch' + (!src || src.settle !== false ? ' on' : '') + '" id="rk_settle" data-switch></button><span style="font-size:12px">计入结算</span>' +
        '</div></div>' +
        '<div class="field" style="grid-column:1/-1"><label>可检票种</label>' +
        '<div style="display:flex;gap:16px;margin-bottom:8px">' +
        '<label class="rule-chk"><input type="radio" name="rk_tmode" value="不限"' + (!src || ruleTtMode(src) !== '限定' ? ' checked' : '') + '> 不限票种</label>' +
        '<label class="rule-chk"><input type="radio" name="rk_tmode" value="限定"' + (src && ruleTtMode(src) === '限定' ? ' checked' : '') + '> 限定票种</label></div>' +
        '<div id="rk_tt_rows" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px"></div></div>';
    } else if (kind === '演职') {
      html += '<div class="field" style="grid-column:1/-1"><label class="req">关联公司</label>' +
        '<div id="rk_companies" class="chks">' +
        M.staffCompanies.map(function (c) {
          var on = src ? (src.companies || []).indexOf(c.name) >= 0 : false;
          return '<label><input type="checkbox" value="' + esc(c.name) + '"' + (on ? ' checked' : '') + '>' +
            esc(c.name) + (c.status !== '启用' ? '（已停用）' : '') + '</label>';
        }).join('') + '</div></div>';
    } else {
      html += '<div class="field"><label class="req">过机模式</label><select class="select" id="rk_pt"><option value="">请选择</option>' +
        M.passThrough.map(function (p) {
          return '<option value="' + esc(p.code) + '"' + (p.code === (src ? src.passThrough : '') ? ' selected' : '') + '>' +
            esc(p.code + ' ' + p.name + '（' + ptCredText(p) + '）') + '</option>';
        }).join('') + '</select></div>';
    }
    html += '</div>';
    if (kind === '检票') {
      html += '<div class="form-grid" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600">检票管理</label></div>' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600;font-size:12px;color:var(--muted)">关联账号</label></div>' +
        radioRow('rk_accMode', '账号范围', ['不限账号', '限定账号'], sg.accMode || '不限账号') +
        '<div class="field" style="grid-column:1/-1" id="rk_accs_wrap"><label>可检账号</label>' +
        '<div id="rk_accs" class="chks">' +
        M.checkAccounts.filter(function (a) { return a.status === '启用'; }).map(function (a) {
          var on = (sg.accounts || []).indexOf(a.account) >= 0;
          return '<label><input type="checkbox" value="' + esc(a.account) + '"' + (on ? ' checked' : '') + '>' +
            esc(a.name + '（' + a.account + '）') + '</label>';
        }).join('') + '</div></div>' +
        '<div class="field" style="grid-column:1/-1"><label style="font-weight:600;font-size:12px;color:var(--muted)">关联设备</label>' +
        '<div id="rk_dev_box">' + devPickTable('检票', picked, RF.code, src && src.entrance ? src.entrance.channelType : '观众通道') + '</div></div>' +
        '</div>';
    } else {
      html += '<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">' +
        '<label class="req" style="font-size:13px;font-weight:600">关联设备</label>' +
        '<div id="rk_dev_box" style="margin-top:8px">' + devPickTable(kind, picked, RF.code, '') + '</div></div>';
    }

    $('#modalMask').classList.add('wide');
    $('#modalTitle').textContent = (RF.code ? '编辑' : '新建') + RULE_META[kind].title + (RF.code ? ' · ' + RF.code : '');
    $('#modalBody').innerHTML = html;

    var box = $('#rk_tt_rows');
    if (box) renderRkTt(src ? src.tickets : []);
    var tmodeSync = function () {
      var wrap = $('#rk_tt_rows');
      if (!wrap) return;
      wrap.style.display = rv('rk_tmode') === '限定' ? 'flex' : 'none';
    };
    $$('input[name="rk_tmode"]').forEach(function (x) { x.addEventListener('change', tmodeSync); });
    tmodeSync();
    var pj = $('#rk_project');
    if (pj) {
      pj.addEventListener('change', function () {
        var sel = $('#rk_session');
        if (sel) sel.innerHTML = sessOptionsOf(pj.value, '');
        renderRkTt([]);
      });
    }
    var se = $('#rk_session');
    if (se) se.addEventListener('change', function () { renderRkTt([]); });
    /* 通道类型换了，可选设备跟着换：不匹配的设备先留在此列表，切回来仍保留勾选 */
    var devSel = $$('#ruleDevs input[data-dev]').filter(function (c) { return c.checked; })
      .map(function (c) { return c.value; });
    RF.devSel = devSel;
    (function bindDevSel() {
      var b = $('#rk_dev_box');
      if (!b) return;
      b.addEventListener('change', function (e) {
        var t = e.target;
        if (!t || !t.dataset || t.dataset.dev == null) return;
        var i = devSel.indexOf(t.value);
        if (t.checked) { if (i < 0) devSel.push(t.value); }
        else if (i >= 0) devSel.splice(i, 1);
      });
    })();
    function rerenderDev() {
      var box2 = $('#rk_dev_box');
      if (!box2) return;
      box2.innerHTML = devPickTable(RF.kind, devSel, RF.code || '', rv('rk_channel') || '');
    }
    $$('input[name="rk_channel"]').forEach(function (x) {
      x.addEventListener('change', function () {
        rerenderDev();
        /* 身份优先原则与演职侧配置只在混合通道下出现 */
        var ib = $('#rk_idpri_box');
        if (ib) ib.style.display = rv('rk_channel') === '混合通道' ? '' : 'none';
        var mw = $('#rk_mix_wrap');
        if (mw) mw.style.display = rv('rk_channel') === '混合通道' ? 'grid' : 'none';
        validateRuleForm();
      });
    });
    var accModeSync = function () {
      var w = $('#rk_accs_wrap');
      if (w) w.style.display = rv('rk_accMode') === '限定账号' ? 'block' : 'none';
    };
    $$('input[name="rk_accMode"]').forEach(function (x) { x.addEventListener('change', accModeSync); });
    accModeSync();
    /* 两种时间方式互斥：跟随演出填前后分钟，自定义填起止时间 */
    var timeModeSync = function () {
      var custom = rv('rk_timeMode') === '自定义';
      var fw = $('#rk_follow_wrap'), xw = $('#rk_fixed_wrap');
      if (fw) fw.style.display = custom ? 'none' : 'contents';
      if (xw) xw.style.display = custom ? 'contents' : 'none';
    };
    $$('input[name="rk_timeMode"]').forEach(function (x) { x.addEventListener('change', timeModeSync); });
    timeModeSync();
    /* 仅验票码不校验证件，未绑定处理无意义，直接隐藏 */
    var levelSync = function () {
      var w = $('#rk_unbound_wrap');
      if (w) w.style.display = rv('rk_level') === '仅验票码' ? 'none' : 'contents';
    };
    $$('input[name="rk_level"]').forEach(function (x) { x.addEventListener('change', levelSync); });
    levelSync();
    var ttBox = $('#rk_tt_rows');
    if (ttBox) {
      ttBox.addEventListener('change', function (e) {
        if (e.target && e.target.hasAttribute('data-tt')) {
          var tm = e.target.parentElement.querySelector('[data-tt-times]');
          if (tm) tm.disabled = !e.target.checked;
          var chip = e.target.parentElement;
          if (chip && chip.classList) chip.classList.toggle('on', e.target.checked);
        }
        validateRuleForm();
      });
    }
    var mb = $('#modalBody');
    if (mb) { mb.oninput = function () { validateRuleForm(); }; mb.onchange = function () { validateRuleForm(); }; }
    validateRuleForm();
  }

  function validateRuleForm() {
    var box = $('#ruleErr');
    var errs = [];
    if (!iv('rk_name').trim()) errs.push('规则名称不能为空');
    if (RF.kind === '检票') {
      if (!iv('rk_project')) errs.push('请选择项目');
      if (!iv('rk_entName').trim()) errs.push('入口名称不能为空');
      if (rv('rk_timeMode') === '自定义') {
        if (!iv('rk_timeFrom') || !iv('rk_timeTo')) errs.push('自定义时间要选完整的检票开始 / 结束时间');
        else if (iv('rk_timeFrom') >= iv('rk_timeTo')) errs.push('检票结束时间要晚于开始时间');
      } else {
        if (iv('rk_before') === '' || !(+iv('rk_before') >= 0)) errs.push('开演前分钟数需为 0 或正数');
        if (iv('rk_after') === '' || !(+iv('rk_after') >= 0)) errs.push('开演后分钟数需为 0 或正数');
      }
      if (!(+iv('rk_limit') >= 1)) errs.push('可检总次数至少为 1');
      if (rv('rk_tmode') === '限定' && !$$('#rk_tt_rows input[data-tt]').filter(function (c) { return c.checked; }).length) {
        errs.push('限定票种时至少要勾一个票种，否则这条规则检不了任何票');
      }
    } else if (RF.kind === '演职') {
      if (!$('#rk_companies') || !$$('#rk_companies input:checked').length) errs.push('请至少选择一家公司');
    } else if (!iv('rk_pt')) {
      errs.push('请选择过机模式');
    }
    var devCodes = (RF.kind === '检票' && RF.devSel) ? RF.devSel.slice()
      : $$('#ruleDevs input[data-dev]').filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    var devs = devCodes.map(function (v) { return { value: v }; });
    if (!devs.length) errs.push('请至少关联一台设备，否则规则没有下发对象');
    var occ = [];
    devs.forEach(function (c) {
      var o = devOccupiedBy(c.value, RF.code || '');
      if (o) occ.push(c.value + '（已被 ' + o.code + ' 选用）');
    });
    if (occ.length) errs.push('设备只能被一条规则选中：' + occ.join('、'));
    if (RF.kind === '检票') {
      if (rv('rk_channel') === '混合通道') {
        if (!$('#rk_mix_companies') || !$$('#rk_mix_companies input:checked').length) {
          errs.push('混合通道要同时接待演职人员，请在演职侧至少选择一家公司');
        }
      }
      var wantLink = CHANNEL_LINK[rv('rk_channel') || '观众通道'];
      var badDev = devs.filter(function (c) {
        var d = M.devices.filter(function (x) { return x.code === c.value; })[0];
        return d && wantLink && d.link !== wantLink;
      }).map(function (c) { return c.value; });
      if (badDev.length) errs.push('设备 ' + badDev.join('、') + ' 的连接类型与通道类型不匹配（需 ' + (wantLink || '—') + '）');
    }
    if (box) box.innerHTML = errs.length ? alertBar('<b>校验未通过</b>　' + errs.join('；'), 'error') : '';
    return errs;
  }

  function keepRuleOpen() {
    modalAction = saveRuleForm;
    $('#modalMask').classList.add('wide');
    $('#modalMask').hidden = false;
  }
  function saveRuleForm() {
    var errs = validateRuleForm();
    if (errs.length) { toast(errs[0]); keepRuleOpen(); return; }
    var devs = (RF.kind === '检票' && RF.devSel) ? RF.devSel.slice()
      : $$('#ruleDevs input[data-dev]').filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    var r = RF.code ? ruleByCode(RF.code) : null;
    if (!r) {
      r = { code: nextRuleCode(RF.kind), kind: RF.kind, status: '启用', updated: nowStr() };
      M.rules.push(r);
    }
    r.name = iv('rk_name').trim();
    r.devices = devs;
    r.updated = nowStr();
    r.op = 'Allochen | 陈岩';
    r.opTime = nowStr();
    if (RF.kind === '检票') {
      r.project = iv('rk_project');
      r.session = iv('rk_session');
      r.round = iv('rk_round').trim();
      r.entrance = {
        name: iv('rk_entName').trim(),
        channelType: rv('rk_channel') || '观众通道',
        identityPriority: rv('rk_channel') === '混合通道' ? (iv('rk_idpri') || '按照提示进行选择') : '',
        venue: iv('rk_venue'), hall: iv('rk_hall'),
        zone: iv('rk_zone').trim(), floor: iv('rk_floor').trim(),
        rowPrefixMode: rv('rk_rowPrefixMode') || '不限', rowPrefixValue: iv('rk_rowPrefixValue').trim(),
        rowSuffixMode: rv('rk_rowSuffixMode') || '不限', rowSuffixValue: iv('rk_rowSuffixValue').trim(),
        parity: rv('rk_parity') || '不限'
      };
      r.strategy = {
        timeMode: rv('rk_timeMode') || '跟随演出',
        timeFrom: dtOut(iv('rk_timeFrom')),
        timeTo: dtOut(iv('rk_timeTo')),
        before: Math.max(0, +iv('rk_before') || 0),
        after: Math.max(0, +iv('rk_after') || 0),
        level: rv('rk_level') || '仅验票码',
        unbound: rv('rk_level') === '仅验票码' ? '' : (rv('rk_unbound') || '拒绝入场'),
        hitPriority: rv('rk_hit') || '最近开场优先',
        accMode: rv('rk_accMode') || '不限账号',
        accounts: rv('rk_accMode') === '限定账号'
          ? $$('#rk_accs input:checked').map(function (c) { return c.value; }) : []
      };
      r.limit = Math.max(1, +iv('rk_limit') || 1);
      r.staffGroups = r.entrance.channelType === '混合通道' && $('#rk_mix_companies')
        ? $$('#rk_mix_companies input:checked').map(function (c) { return c.value; }) : [];
      r.countMode = iv('rk_countMode') || COUNT_MODES[1];
      r.settle = $('#rk_settle').classList.contains('on');
      r.ticketMode = rv('rk_tmode') || '不限';
      r.tickets = r.ticketMode === '限定'
        ? $$('#rk_tt_rows input[data-tt]').filter(function (c) { return c.checked; }).map(function (c) {
          var tm = c.parentElement.querySelector('[data-tt-times]');
          return { tt: c.value, times: Math.max(1, +(tm ? tm.value : 1) || 1) };
        })
        : [];
    } else if (RF.kind === '演职') {
      r.companies = $$('#rk_companies input:checked').map(function (c) { return c.value; });
    } else {
      r.passThrough = iv('rk_pt');
    }
    closeModal();
    closeDrawer();
    route();
    toast('已保存 ' + r.code + '，关联 ' + devs.length + ' 台设备');
  }

  function openRuleForm(kind, code, pre) {
    RF = { kind: kind, code: code || '', pre: pre || {} };
    paintRuleForm();
    modalAction = saveRuleForm;
    $('#modalMask').hidden = false;
  }

  function devRuleText(code) {
    var r = ruleOfDevice(code);
    if (!r) return '未绑定';
    return r.code + ' ' + r.name + '（' + RULE_META[r.kind].title + '）' + (r.status === '停用' ? ' · 已停用' : '');
  }

  /* 设备侧设置所属规则：按连接类型列出可匹配的规则，单选；保存后从原规则里移除 */
  function openDevRule(code) {
    var d = M.devices.filter(function (x) { return x.code === code; })[0];
    if (!d) return;
    var cur = ruleOfDevice(code);
    var kinds = ruleKindsForDevice(d);
    var opts = M.rules.filter(function (r) { return kinds.indexOf(r.kind) >= 0; });
    $('#modalTitle').textContent = '设置所属规则 · ' + d.code;
    $('#modalBody').innerHTML =
      '<div class="inline-note">这台设备连接类型是「' + esc(d.link) + '」，只能被 ' +
      esc(kinds.length ? kinds.map(function (k) { return RULE_META[k].title; }).join(' / ') : '—') +
      ' 选中。一台设备只能属于一条规则：保存后会自动从原规则里移除。</div>' +
      '<div id="devRulePick" style="display:block;margin-top:12px">' +
      '<label style="display:block;margin-bottom:8px"><input type="radio" name="devRule" value=""' +
      (!cur ? ' checked' : '') + '> 不绑定（空闲）</label>' +
      (opts.length ? opts.map(function (r) {
        return '<label style="display:block;margin-bottom:8px"><input type="radio" name="devRule" value="' + esc(r.code) + '"' +
          (cur && cur.code === r.code ? ' checked' : '') + '> <b class="mono">' + esc(r.code) + '</b> ' + esc(r.name) +
          '<span class="sect-src"> · ' + esc(RULE_META[r.kind].title) + ' · 已关联 ' + (r.devices || []).length + ' 台</span></label>';
      }).join('') : '<div class="inline-note">当前没有与这台设备匹配的规则，请先到对应规则页新建。</div>') +
      '</div>';
    modalAction = function () {
      var p = document.querySelector('input[name="devRule"]:checked');
      var to = p ? p.value : '';
      M.rules.forEach(function (r) {
        var i = (r.devices || []).indexOf(code);
        if (i >= 0 && r.code !== to) r.devices.splice(i, 1);
      });
      if (to) {
        var tr = ruleByCode(to);
        if (tr) {
          tr.devices = tr.devices || [];
          if (tr.devices.indexOf(code) < 0) tr.devices.push(code);
          tr.updated = nowStr();
        }
      }
      closeModal();
      closeDrawer();
      route();
      toast(to ? '已把 ' + code + ' 归到规则 ' + to : '已解除 ' + code + ' 的规则绑定');
    };
    $('#modalMask').hidden = false;
  }

  /* ================= 刷证模拟 ================= */

  /* 把场次名「12-20 19:30」还原成开演时间；年份取当前年，够原型演示用 */
  function sessStart(se) {
    var m = se ? /(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(se.name) : null;
    if (!m) return null;
    return new Date((new Date()).getFullYear(), +m[1] - 1, +m[2], +m[3], +m[4]);
  }
  /* 结束时间 = 开演 + 演出时长（场次带 dur，缺省 120 分钟） */
  function sessEnd(se) {
    var st = sessStart(se);
    return st ? new Date(st.getTime() + (se && se.dur ? se.dur : 120) * 60000) : null;
  }
  function fmtDT(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  PAGE.simulate = {
    title: '刷证模拟',
    desc: '选一台设备、一个凭证、一个检票账号与一个时间，按 5 步走一遍：身份 → 规则 → 策略 / 公司 / 模式 → 时间窗 → 次数与结算。设备先定「能验什么」，再用设备所属的那条规则定「按什么放行」；一台设备只会命中一条规则。原型只做判定，不写入通过记录。',
    render: function () {
      var dOpts = M.devices.map(function (d) {
        var rl = ruleOfDevice(d.code);
        return '<option value="' + esc(d.code) + '"' + (d.code === 'GT-A02' ? ' selected' : '') + '>' +
          esc(d.code + ' · ' + d.name + '（' + d.link + '）' + (rl ? ' → ' + rl.code : ' → 未绑定规则')) + '</option>';
      }).join('');
      var cOpts = M.checkDetails.map(function (t) {
        return '<option value="票码|' + esc(t.tn) + '"' + (t.tn === 'T-88015' ? ' selected' : '') + '>' +
          esc('票码 · ' + t.tn + ' · ' + t.project + ' · ' + t.row + ' ' + t.seat) + '</option>';
      }).join('') + M.staff.map(function (s) {
        return '<option value="凭证|' + esc(s.certNo) + '">' +
          esc('凭证 · ' + s.name + ' · ' + s.company + ' · ' + s.certNo) + '</option>';
      }).join('');
      var aOpts = M.checkAccounts.filter(function (a) { return a.status === '启用'; }).map(function (a) {
        return '<option value="' + esc(a.account) + '"' + (a.account === 'zhangqiang' ? ' selected' : '') + '>' +
          esc(a.name + '（' + a.account + '）') + '</option>';
      }).join('');
      return pageHead(this.title, this.desc, '<button class="btn btn-primary" id="simRun">模拟刷证</button>') +
        panel('<div class="panel-body"><div class="form-grid">' +
          '<div class="field"><label>设备</label><select class="select" id="simDev">' + dOpts + '</select>' +
          '<span class="hint">设备连接类型决定能验票 / 证件 / 仅过机，所属规则决定放行依据</span></div>' +
          '<div class="field"><label>凭证</label><select class="select" id="simCred">' + cOpts + '</select>' +
          '<span class="hint">票码来自检票过机明细，凭证来自演职人员档案</span></div>' +
          '<div class="field"><label>检票账号</label><select class="select" id="simAcc">' + aOpts + '</select>' +
          '<span class="hint">手机端登录账号，只在检票规则指定了限定账号的策略时才判</span></div>' +
          '<div class="field"><label>刷证时间</label><input class="input" type="datetime-local" id="simTime">' +
          '<span class="hint">检票按场次 ± 策略时间窗，演职按证件有效期，过机按模式有效期</span></div>' +
          '</div></div>', '<h2>输入</h2><span class="sect-src">默认是一个可放行的样例</span>') +
        '<div id="simBody"></div>';
    },
    mount: function () {
      var timeEl = $('#simTime');
      function fillTime() {
        var cv = $('#simCred').value.split('|');
        var t = cv[0] === '票码'
          ? M.checkDetails.filter(function (x) { return x.tn === cv.slice(1).join('|'); })[0] : null;
        var se = t ? M.sessions.filter(function (x) { return x.code === t.session; })[0] : null;
        var st = sessStart(se);
        timeEl.value = st ? dtVal(fmtDT(new Date(st.getTime() - 30 * 60000))) : dtVal(nowStr());
      }
      fillTime();
      $('#simCred').addEventListener('change', fillTime);
      $('#simDev').addEventListener('change', fillTime);

      function step(no, title, text, tag, tone) {
        return '<div class="chain-step"><div class="chain-no">' + no + '</div><div class="chain-main">' +
          '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' +
          (tag ? '<span class="chain-tag ' + (tone || '') + '">' + esc(tag) + '</span>' : '') +
          '</div></div>';
      }

      $('#simRun').addEventListener('click', function () {
        var dv = M.devices.filter(function (x) { return x.code === $('#simDev').value; })[0];
        var cv = $('#simCred').value.split('|');
        var ctype = cv[0], cval = cv.slice(1).join('|');
        var when = new Date(dtOut(timeEl.value));
        var acc = $('#simAcc').value;
        var accObj = M.checkAccounts.filter(function (a) { return a.account === acc; })[0];
        var steps = [], reject = '', resultNote = '';

        var ticket = ctype === '票码'
          ? (M.checkDetails.filter(function (x) { return x.tn === cval; })[0] || null) : null;
        var stf = ctype === '凭证'
          ? (M.staff.filter(function (s) { return s.certNo === cval || s.rfid === cval; })[0] || null) : null;
        var se = ticket ? M.sessions.filter(function (x) { return x.code === ticket.session; })[0] : null;
        var rl = dv ? ruleOfDevice(dv.code) : null;
        var stg = rl && rl.kind === '检票' ? rl.strategy : null;
        var pt = rl && rl.kind === '过机'
          ? M.passThrough.filter(function (x) { return x.code === rl.passThrough; })[0] : null;

        /* 1 身份：设备连接类型决定能验什么 */
        var canTicket = !!dv && (dv.link === '仅验票' || dv.link === '验票+演职人员');
        var canStaff = !!dv && (dv.link === '仅演职人员' || dv.link === '验票+演职人员');
        var identity = '无法识别';
        if (ctype === '票码' && ticket) identity = '票';
        else if (stf) identity = rl && rl.kind === '过机' ? '普通过机' : '演职人员';
        var idOk = identity === '票' ? canTicket
          : identity === '演职人员' ? canStaff
            : identity === '普通过机' ? (!!dv && dv.link === '仅过机') : false;
        steps.push(step(1, '身份判定',
          '设备 ' + (dv ? dv.code + '（' + dv.link + '）' : '—') + ' 读到 ' + ctype + ' ' + cval + '，判定身份：' + identity + '；' +
          (identity === '票' ? '票码需要设备能验票' : identity === '普通过机' ? '过机只记通行' : '按人员档案核验证件') + '。',
          identity === '无法识别' ? '凭证无法识别 → 拒绝' : (idOk ? '身份 = ' + identity + '，继续' : '设备不验这种凭证 → 拒绝'),
          identity === '无法识别' || !idOk ? 'bad' : 'ok'));
        if (identity === '无法识别') reject = '凭证无法识别：票码不在票面数据里，证件也不在人员档案里';
        else if (!idOk) reject = '设备 ' + dv.code + ' 的连接类型是「' + dv.link + '」，不验 ' + identity + ' 这种凭证';

        /* 2 规则：设备所属的那一条规则 */
        var ruleMatch = false, ruleWhy = '';
        if (!rl) {
          ruleWhy = '这台设备还没有被任何规则选中，没有放行依据';
        } else if (rl.status !== '启用') {
          ruleWhy = '设备所属规则 ' + rl.code + ' 已停用';
        } else if (rl.kind === '检票') {
          var okSess = rl.session ? (ticket && rl.session === ticket.session) : true;
          var okProj = rl.project === (ticket ? ticket.project : '');
          ruleMatch = !!ticket && okSess && okProj;
          ruleWhy = ruleMatch
            ? '规则 ' + rl.code + ' 覆盖 ' + (rl.session || '项目级 ' + rl.project) + '，与本票一致'
            : '规则 ' + rl.code + ' 只服务 ' + (rl.session ? rl.session : '项目 ' + rl.project) + '，与本次凭证不匹配';
        } else if (rl.kind === '演职') {
          ruleMatch = !!stf && (rl.companies || []).indexOf(stf.company) >= 0;
          ruleWhy = ruleMatch
            ? '规则 ' + rl.code + ' 覆盖公司 ' + ((rl.companies || []).join(' / ')) + '，含 ' + stf.company
            : '规则 ' + rl.code + ' 只覆盖 ' + ((rl.companies || []).join(' / ')) + '，不含 ' + (stf ? stf.company : '该人员');
        } else {
          ruleMatch = !!pt;
          ruleWhy = ruleMatch ? '规则 ' + rl.code + ' 引用过机模式 ' + pt.code + ' ' + pt.name : '规则 ' + rl.code + ' 没有引用有效的过机模式';
        }
        steps.push(step(2, '规则匹配',
          '设备 ' + (dv ? dv.code : '—') + ' 所属规则：' + (rl ? rl.code + ' ' + rl.name + '（' + RULE_META[rl.kind].title + '）' : '未绑定') +
          '。' + ruleWhy + '。',
          ruleMatch ? '命中规则 ' + rl.code : (rl ? '规则不适用 → 拒绝' : '无规则 → 拒绝'), ruleMatch ? 'ok' : 'bad'));
        if (!reject && !ruleMatch) reject = ruleWhy;

        /* 3 策略 / 公司 / 过机模式；检票顺带判账号 */
        var accOk = true;
        if (rl && rl.kind === '检票') {
          var limited = stg && stg.accMode === '限定账号';
          var pool = limited ? (stg.accounts || []) : [];
          accOk = !limited || pool.indexOf(acc) >= 0;
          steps.push(step(3, '策略解析',
            '策略写在规则上：检票时间 ' + ruleTimeText(stg) + '，校验强度 ' + stg.level +
            '，' + (stg.level === '仅验票码' ? '仅验票码不涉及未绑定处理' : '未绑定处理 ' + stg.unbound) +
            '，命中优先级 ' + stg.hitPriority + '；' +
            (limited
              ? '账号范围：限定 ' + pool.length + ' 个（' + (accNames(pool).join(' / ') || '0 个') + '），当前账号 ' +
                (accObj ? accObj.name : acc) + (accOk ? ' 在名单内' : ' 不在名单内')
              : '账号范围：不限账号'),
            accOk ? '策略已解析' : '账号不可检 → 拒绝', accOk ? 'ok' : 'bad'));
          if (!reject && !accOk) reject = '账号「' + (accObj ? accObj.name : acc) + '」不在该策略的可检账号名单里';
        } else if (rl && rl.kind === '演职') {
          var strength = stf && stf.staffVerify ? stf.staffVerify.strength : '—';
          steps.push(step(3, '公司与人证',
            '人员 ' + (stf ? stf.name : '—') + ' 属于 ' + (stf ? stf.company : '—') + '，证件级别 ' +
            (stf ? stf.certLevel : '—') + '，核验强度按档案为「' + strength + '」（凭证由身份识别决定：' +
            (stf ? stf.identityType : '—') + '）。',
            '按人员档案放行', 'ok'));
        } else if (pt) {
          steps.push(step(3, '过机模式',
            '模式 ' + pt.code + ' ' + pt.name + '：受理 ' + ptCredText(pt) +
            '，有效期 ' + (pt.validFrom || '—') + ' ~ ' + (pt.validTo || '—') + '；只记通行、不核销次数。',
            '按模式放行', 'ok'));
        } else {
          steps.push(step(3, '策略解析', '没有命中的规则，无从解析策略 / 公司 / 模式。', '未执行', 'bad'));
        }

        /* 4 时间窗 */
        if (rl && rl.kind === '检票' && stg) {
          var st = sessStart(se);
          if (st) {
            var custom = stg.timeMode === '自定义';
            var from = custom ? new Date(dtOut(stg.timeFrom)) : new Date(st.getTime() - stg.before * 60000);
            var to = custom ? new Date(dtOut(stg.timeTo)) : new Date(st.getTime() + stg.after * 60000);
            var inWin = when >= from && when <= to;
            steps.push(step(4, '时间窗校验',
              '开演 ' + fmtDT(st) + (custom ? '，自定义：固定窗口 ' : '，跟随演出：开演前后偏移 ') +
              fmtDT(from) + ' ~ ' + fmtDT(to) + '；本次刷证 ' + fmtDT(when) + '。',
              inWin ? '在窗口内，继续' : '不在窗口内 → 拒绝', inWin ? 'ok' : 'bad'));
            if (!reject && !inWin) reject = '刷证时间不在策略允许的检票窗口内（' + fmtDT(from) + ' ~ ' + fmtDT(to) + '）';
          } else {
            steps.push(step(4, '时间窗校验', '场次没有可解析的开演时间，跳过。', '未执行', 'bad'));
          }
        } else if (stf) {
          var vf = new Date(dtOut(stf.validFrom)), vt = new Date(dtOut(stf.validTo));
          var inValid = when >= vf && when <= vt;
          steps.push(step(4, '有效期校验',
            '人员档案有效期 ' + stf.validFrom + ' ~ ' + stf.validTo + '；本次刷证 ' + fmtDT(when) + '。',
            inValid ? '在有效期内，继续' : '已过有效期 → 拒绝', inValid ? 'ok' : 'bad'));
          if (!reject && !inValid) reject = '证件已过有效期（' + stf.validFrom + ' ~ ' + stf.validTo + '）';
        } else if (pt) {
          var pf = pt.validFrom ? new Date(dtOut(pt.validFrom)) : null;
          var pto = pt.validTo ? new Date(dtOut(pt.validTo)) : null;
          var inPt = (!pf || when >= pf) && (!pto || when <= pto);
          steps.push(step(4, '有效期校验',
            '过机模式有效期 ' + (pt.validFrom || '不限') + ' ~ ' + (pt.validTo || '不限') + '；本次刷证 ' + fmtDT(when) + '。',
            inPt ? '在有效期内，继续' : '不在有效期内 → 拒绝', inPt ? 'ok' : 'bad'));
          if (!reject && !inPt) reject = '不在过机模式的有效期内';
        } else {
          steps.push(step(4, '时间窗校验', '没有可用规则，时间窗无从判定。', '未执行', 'bad'));
        }

        /* 5 次数与结算 */
        var passes = 0;
        if (rl && rl.kind === '检票') {
          passes = M.records.filter(function (x) {
            return x.cred === cval && x.identity === '票' && x.result === '通过' &&
              String(x.object || '').split(' / ').indexOf(rl.code) >= 0;
          }).length;
          var ttOk = true, ttWhy = '';
          if (rl.ticketMode === '限定') {
            var hit = (rl.tickets || []).filter(function (t) { return t.tt === (ticket ? ticket.tt : ''); })[0];
            if (!(rl.tickets || []).length) { ttOk = false; ttWhy = '规则限定了票种却一个都没勾，任何票种都检不了'; }
            else if (!hit) { ttOk = false; ttWhy = '票种 ' + (ticket ? ttLabel(ticket.tt) : '—') + ' 不在本规则的可检票种内'; }
            else ttWhy = '票种 ' + ttLabel(ticket.tt) + ' 本规则放行 ' + hit.times + ' 次；';
          } else {
            ttWhy = '规则不限票种；';
          }
          var over = countsTimes(rl) && passes >= rl.limit;
          steps.push(step(5, '次数与结算',
            ttWhy + '这张票在规则 ' + rl.code + ' 上已有 ' + passes + ' 次通过记录，规则允许 ' + rl.limit + ' 次（' +
            countText(rl) + '）；结算口径：' + (rl.settle ? '计入结算' : '不计入结算') + '。',
            !ttOk ? '票种不符 → 拒绝' : (over ? '超出可检次数 → 拒绝' : (rl.settle ? '可放行，记录通行并计费' : '可放行，记录通行但不计费')),
            !ttOk || over ? 'bad' : 'ok'));
          if (!reject && !ttOk) reject = ttWhy;
          if (!reject && over) reject = '已有 ' + passes + ' 次通过，超过本规则允许的 ' + rl.limit + ' 次';
          if (!reject) resultNote = rl.settle ? '放行后写入一条通过记录并计入结算' : '放行后写入一条通过记录，不计入结算';
        } else if (rl && rl.kind === '演职') {
          steps.push(step(5, '次数与结算',
            '演职人员只记通行：不核销次数、不产生结算号，凭证与核验强度按人员档案执行。',
            '可放行，不计次不计费', 'ok'));
          if (!reject) resultNote = '放行后写入一条演职人员过机记录';
        } else if (rl && rl.kind === '过机') {
          steps.push(step(5, '次数与结算',
            '普通过机只记通行：不核销次数、不产生结算号。',
            '可放行，不计次不计费', 'ok'));
          if (!reject) resultNote = '放行后写入一条普通过机记录';
        } else {
          steps.push(step(5, '次数与结算', '没有规则，无法计次结算。', '未执行', 'bad'));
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
              ['凭证', ctype + ' ' + cval],
              ['设备', dv ? dv.code + ' ' + dv.name + '（' + dv.link + '）' : '—'],
              ['命中规则', rl ? rl.code + ' ' + rl.name + '（' + RULE_META[rl.kind].title + '）' : '—'],
              ['规则依据', rl && rl.kind === '检票' ? ruleEntName(rl) + ' · ' + (rl.session || '项目级') :
                rl && rl.kind === '演职' ? (rl.companies || []).join(' / ') : pt ? pt.code + ' ' + pt.name : '—'],
              ['策略', stg ? ruleTimeText(stg) + ' · ' + stg.level + ' · ' +
                (stg.accMode === '限定账号' ? '限定 ' + (stg.accounts || []).length + ' 个账号' : '不限账号') : '—'],
              ['检票账号', rl && rl.kind === '检票'
                ? ((accObj ? accObj.name : acc) + '（' + acc + '）' + (accOk ? ' · 可检' : ' · 不可检')) : '不适用'],
              ['已检次数', rl && rl.kind === '检票' ? passes + ' 次' : '不计次'],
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
    desc: '项目由接入机构自动进来：主动推送的实时落库，定时拉取的按频率自动拉取，不人工新增。项目只决定场次范围，不直接产生规则。场次数、售票数、处理状态由其下场次聚合，处理状态显示为「已处理场次 / 总场次」（如 3 / 4）；状态由演出起止时间与今天比较算出来。入口与策略都在该项目的检票规则里配。',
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
        var demo = projRules(r.name).length > 0;
        return esc(r.name) + (demo ? ' <span class="pill pill-brand" title="该项目已配检票规则，点开可看">已配规则</span>' : '');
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
      var pRules = projRules(r.name);
      /* 项目下全部场次已处理，才允许新建检票规则、推送三方闸机 */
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
          (pAll ? '' : alertBar('<b>为什么上面两个按钮不可点</b>　项目下还有 ' + (st.total - st.done) + ' 个场次未处理，全部处理完才能新建检票规则与推送三方闸机。', 'warn')) +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<a class="btn btn-sm" href="#/sessions?project=' + encodeURIComponent(r.name) + '">查看场次列表（' + ss.length + '）</a>' +
          '<a class="btn btn-sm btn-primary' + pOff + '"' + pTip + ' href="#/checkRules?new=1&project=' +
          encodeURIComponent(r.name) + '">新建检票规则</a>' +
          '<button class="btn btn-sm' + pOff + '"' + pDis + ' data-act="pushVendor" data-scope="project" data-key="' + esc(r.name) + '">推送三方闸机</button>' +
          '</div>' +
          '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">检票规则</span>' +
          '<span class="sect-src">项目级规则覆盖本项目全部场次；场次级规则只服务那一场 · 共 ' + pRules.length + ' 条</span></div>' +
          '<div class="sect-body">' + rulesSect(pRules, '该项目还没有检票规则。点「新建检票规则」会打开表单，项目已带入，补全入口、策略与设备即可。') +
          '</div></div>'
      };
    }
  });

  PAGE.sessions = listPage({
    title: '场次列表',
    desc: '场次由接入机构自动进来（主动推送实时落库 / 定时拉取自动同步），不人工新增，所以只记录接入时间。场次是检票规则的覆盖范围之一：详情里可点「新建检票规则」，场次与项目自动带入。票数据未处理的场次不能检票，需勾选后批量处理。',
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
      /* 本页开了勾选列，单元格下标要比列序号整体 +1 */
      { label: '接入机构', col: 8, options: ['保利票务系统', '活动系统', '猫眼票务', '大麦网'] },
      { label: '处理状态', col: 10, options: ['已处理', '待处理'] }
    ],
    toolbarActions:
      '<button class="btn btn-primary" data-act="sync">批量处理</button>',
    cols: [
      { t: '场次编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '所属项目', k: 'project' },
      { t: '场次名称', k: 'name', r: function (r) {
        return esc(r.name) + (sessRules(r.code).length
          ? ' <span class="pill pill-brand" title="该场次已配检票规则，点开可看">已配规则</span>' : '');
      } },
      { t: '场次标签', k: 'tag', r: function (r) { return r.tag ? pill(r.tag) : '—'; } },
      { t: '开始时间', k: 'start', r: function (r) {
        var st = sessStart(r);
        return st ? '<span class="mono">' + esc(fmtDT(st)) + '</span>' : '—';
      } },
      { t: '结束时间', k: 'end', r: function (r) {
        var en = sessEnd(r);
        return en ? '<span class="mono">' + esc(fmtDT(en)) + '</span>' : '—';
      } },
      { t: '演出场馆', k: 'hall' },
      { t: '接入机构', k: 'org' },
      { t: '接入时间', k: 'syncTime', r: function (r) { return '<span class="mono">' + esc(r.syncTime) + '</span>'; } },
      { t: '处理状态', k: 'syncStatus', r: function (r) { return pill(r.syncStatus); } },
      { t: '检票规则', k: 'rules', r: function (r) { return sessRules(r.code).length + ' 条'; } },
      { t: '票种数', k: 'tts', r: function (r) { return sessTicketTypes(r.code).length + ' 个'; } }
    ],
    detail: function (r) {
      var srs = sessRules(r.code);
      var tts = sessTicketTypes(r.code);
      /* 场次票数据已处理，才允许新建检票规则、推送三方闸机、看监测与明细 */
      var sOk = r.syncStatus === '已处理';
      var sOff = sOk ? '' : ' is-disabled';
      var sTip = sOk ? '' : ' title="' + esc('场次票数据未处理，批量处理后才可操作') + '" onclick="return false"';
      var sDis = sOk ? '' : ' disabled';
      return {
        title: r.name,
        sub: r.code + ' · ' + r.project + ' · ' + r.hall,
        html: kv([['场次编号', r.code, 'mono'],
          ['场次标签', r.tag || '—'],
          ['开始时间', sessStart(r) ? fmtDT(sessStart(r)) : '—', 'mono'],
          ['结束时间', sessEnd(r) ? fmtDT(sessEnd(r)) : '—', 'mono'],
          ['票数', r.tickets], ['已检', sessChecked(r.code)],
          ['票种', tts.length + ' 个（票务系统推送）'],
          ['检票规则', srs.length + ' 条'], ['接入机构', r.org], ['接入时间', r.syncTime],
          ['处理状态', r.syncStatus]]) +
          (r.syncStatus === '待处理'
            ? alertBar('<b>为什么下面按钮不可点</b>　票数据尚未处理完成（分区 / 座位 / 票号未落地），该场次暂不可检票，也不能新建规则或推送三方闸机。在「场次列表」勾选后点「批量处理」。', 'warn')
            : '') +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm' + sOff + '"' + sDis + ' data-act="ticketUrl">入场监测 URL</button>' +
          '<a class="btn btn-sm' + sOff + '"' + sTip + ' href="#/checkDetails?session=' + encodeURIComponent(r.code) + '">检票过机明细</a>' +
          '<a class="btn btn-sm" href="#/ticketTypes?session=' + encodeURIComponent(r.code) + '">票种列表</a>' +
          '<a class="btn btn-sm btn-primary' + sOff + '"' + sTip + ' href="#/checkRules?new=1&project=' +
          encodeURIComponent(r.project) + '&session=' + encodeURIComponent(r.code) + '">新建检票规则</a>' +
          '<button class="btn btn-sm' + sOff + '"' + sDis + ' data-act="pushVendor" data-scope="session" data-key="' + esc(r.code) + '">推送三方闸机</button>' +
          '</div>' +
          '<div class="sect" style="margin-top:14px"><div class="sect-head"><span class="sect-tag">检票规则</span>' +
          '<span class="sect-src">本场次规则 · 共 ' + srs.length + ' 条；项目级规则另算</span></div>' +
          '<div class="sect-body">' + rulesSect(srs, '该场次还没有场次级检票规则。点「新建检票规则」会打开表单，场次与项目已带入，补全入口、策略与设备即可。') +
          '</div></div>' +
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
      { t: '命中规则', k: 'object' },
      { t: '轮次', k: 'round' },
      { t: '结果', k: 'result', r: function (r) { return pill(r.result); } }
    ],
    detail: function (r) {
      return {
        title: '记录 ' + r.id,
        sub: r.time + ' · ' + r.device + ' · ' + r.entrance,
        html: kv([['凭证', r.credType + ' · ' + r.cred, 'mono'], ['身份类型', r.identity],
          ['命中规则', r.object], ['结果', r.result], ['操作人', r.operator || '—'], ['结算号', r.settle, 'mono']]) +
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
    desc: '票种由票务系统随场次一起推送，检票侧只读、不提供新增与修改。项目名称、场次名称与场次时间都从场次表反查，票种本身只带场次编号。「每票可验场次数量」= 这张票能核销几个场次（应与实际覆盖场次数一致）；同一场次能刷几次归检票规则的票种配置管。',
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
          '每票可验场次数量是票面事实，检票侧不提供修改入口；同一场次能刷几次由检票规则配置，需要调整请在票务系统改票种后重新推送。</div>' +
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

  /* ================= 演职人员：临时二维码 ================= */
  function downloadFile(name, mime, content) {
    try {
      var blob = new Blob([content], { type: mime });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    } catch (err) { toast('下载失败：当前浏览器不支持本地导出'); }
  }
  /* 演示用二维码图案：按人员编号生成稳定的方块阵，真实环境由服务端出码 */
  function qrCells(text) {
    var n = 21, seed = 0;
    for (var i = 0; i < text.length; i++) seed = (seed * 131 + text.charCodeAt(i)) % 2147483647;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    function finder(x, y, ox, oy) {
      var dx = x - ox, dy = y - oy;
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null;
      return (dx === 0 || dy === 0 || dx === 6 || dy === 6) || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
    }
    var out = [];
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        var f = finder(x, y, 0, 0);
        if (f === null) f = finder(x, y, n - 7, 0);
        if (f === null) f = finder(x, y, 0, n - 7);
        out.push(f === null ? rnd() > 0.5 : f);
      }
    }
    return out;
  }
  function qrSvg(list) {
    var cell = 6, side = 21 * cell, pad = 14, cap = 20;
    var cols = Math.min(3, list.length), rows = Math.ceil(list.length / cols);
    var W = cols * (side + pad * 2) + pad, H = rows * (side + pad * 2 + cap) + pad;
    var body = list.map(function (s, i) {
      var ox = pad + (i % cols) * (side + pad * 2);
      var oy = pad + Math.floor(i / cols) * (side + pad * 2 + cap);
      var cells = qrCells(s.code + '|' + (s.rfid || '') + '|' + (s.certNo || ''));
      var rects = cells.map(function (on, k) {
        if (!on) return '';
        return '<rect x="' + (ox + (k % 21) * cell) + '" y="' + (oy + Math.floor(k / 21) * cell) +
          '" width="' + cell + '" height="' + cell + '"/>';
      }).join('');
      return '<g fill="#111">' + rects + '</g>' +
        '<text x="' + (ox + side / 2) + '" y="' + (oy + side + 14) + '" font-size="11" text-anchor="middle" fill="#333">' +
        esc(s.name + ' ' + s.code) + '</text>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' +
      '<rect width="100%" height="100%" fill="#fff"/>' + body + '</svg>';
  }
  function downloadQr(list) {
    var name = list.length === 1
      ? '二维码-' + list[0].name + '-' + list[0].code + '.svg'
      : '临时二维码-' + list.length + '人.svg';
    downloadFile(name, 'image/svg+xml;charset=utf-8', qrSvg(list));
    toast('已生成 ' + list.length + ' 张临时二维码');
  }
  function staffActions(r) {    var b = function (act, label, tone) {
      return '<button class="btn btn-sm' + (tone ? ' ' + tone : '') + '" data-act="' + act + '" data-key="' + esc(r.code) + '">' + esc(label) + '</button>';
    };
    var out = r.status === '开通'
      ? [b('toggleStaff', '关闭'), b('editStaff', '编辑')]
      : [b('toggleStaff', '开通'), b('editStaff', '编辑'), b('delStaff', '删除', 'btn-danger')];
    if (r.identityType === '临时二维码') out.push(b('staffQr', '下载二维码'));
    return '<div style="display:flex;gap:6px;flex-wrap:wrap">' + out.join('') + '</div>';
  }

  /* 人员编辑回填：临时二维码时 RFID 与证件号码可留空，统一存 '—' */
  function collectStaffInto(target) {
    target.name = iv('f_name').trim() || target.name;
    target.identityType = rv('f_identityType') || target.identityType;
    target.rfid = iv('f_rfid').trim();
    target.certType = iv('f_certType') || target.certType;
    target.certNo = iv('f_certNo').trim();
    if (target.identityType === '临时二维码') {
      target.rfid = target.rfid || '—';
      target.certNo = target.certNo || '—';
    }
    target.company = iv('f_company') || target.company;
    target.certLevel = iv('f_certLevel') || target.certLevel;
    target.staffVerify = { strength: rv('f_strength') || '仅验证' };
    var v = dtPair('valid');
    if (v.from) target.validFrom = v.from;
    if (v.to) target.validTo = v.to;
    target.opTime = nowStr();
    return target;
  }
  function editStaff(code) {
    var s = M.staff.filter(function (x) { return x.code === code; })[0];
    if (!s) return;
    var data = {};
    Object.keys(s).forEach(function (k) { data[k] = s[k]; });
    data.strength = s.staffVerify ? s.staffVerify.strength : '仅验证';
    data.valid = { from: s.validFrom, to: s.validTo };
    openForm('staff', '编辑人员 · ' + s.code, function () {
      collectStaffInto(s);
      toast('已保存 ' + s.name);
      closeDrawer(); route();
    }, { data: data, locked: ['code'] });
  }

  PAGE.staff = listPage({
    title: '演职人员列表',
    desc: '人员随场次自动带入对象。身份识别决定刷证时用 RFID 还是身份证，证件级别影响可进入的区域。',
    rows: M.staff,
    sel: true,
    opCols: false,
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
      '<button class="btn" data-act="staffImport">批量导入</button>' +
      '<button class="btn" data-act="staffQrBatch">批量下载二维码</button>' +
      '<button class="btn" data-act="export">导出</button>' +
      '<button class="btn" data-act="batchOn">批量开通</button>' +
      '<button class="btn" data-act="batchOff">批量关闭</button>' +
      '<button class="btn" data-act="batchConfig">批量配置</button>' +
      '<button class="btn" data-act="batchDel">批量删除</button>',
    cols: [
      { t: 'RFID', k: 'rfid', r: function (r) { return '<span class="mono">' + esc(r.identityType === 'RFID' ? r.rfid : '—') + '</span>'; } },
      { t: '姓名', k: 'name' },
      { t: '证件类型', k: 'certType' },
      { t: '证件号码', k: 'certNo', r: function (r) {
        return '<span class="mono">' + esc(r.identityType === 'RFID' || !r.certNo ? '—' : r.certNo) + '</span>';
      } },
      { t: '所属公司', k: 'company' },
      { t: '证件级别', k: 'certLevel' },
      { t: '有效期至', k: 'validTo' },
      { t: '核验方式', k: 'verify', r: function (r) {
        return r.staffVerify ? esc(r.identityType + ' · ' + r.staffVerify.strength) : '—';
      } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } },
      { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } },
      { t: '操作', k: 'ops', r: staffActions }
    ],
    detail: function (r) {
      return {
        title: r.name, sub: r.code + ' · ' + r.company,
        html: kv([['身份识别', r.identityType], ['RFID', r.rfid, 'mono'], ['证件类型', r.certType],
          ['证件号码', r.certNo, 'mono'], ['证件级别', r.certLevel],
          ['核验方式', r.staffVerify ? r.identityType + ' · ' + r.staffVerify.strength : '—'],
          ['有效期', r.validFrom + ' ~ ' + r.validTo], ['状态', r.status]]) +
          '<div class="inline-note" style="margin-top:14px">人员不手工关联对象。生成对象时按参与关系自动带入；刷证时由入口的通道类型决定是否走人员路径。身份识别为「临时二维码」时，RFID 与证件号码都可不填，凭二维码过机。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="toggleStaff" data-key="' + esc(r.code) + '">' + (r.status === '开通' ? '关闭' : '开通') + '</button>' +
          '<button class="btn btn-sm" data-act="editStaff" data-key="' + esc(r.code) + '">编辑人员</button>' +
          (r.identityType === '临时二维码' ? '<button class="btn btn-sm" data-act="staffQr" data-key="' + esc(r.code) + '">下载二维码</button>' : '') +
          (r.status === '关闭' ? '<button class="btn btn-sm btn-danger" data-act="delStaff" data-key="' + esc(r.code) + '">删除</button>' : '') +
          '</div>'
      };
    }
  });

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
        var srs = sessRules(r.session);
        var ent = srs.length ? srs.map(function (x) { return ruleEntName(x); }).join(' / ') : '—';
        M.records.push({
          id: 'R-' + (1000 + M.records.length + 1),
          time: t, device: '手动补录', entrance: ent,
          credType: '票码', cred: r.tn, identity: '票',
          object: srs.length ? srs[0].code : '—', round: '手动补录', result: '通过',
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
  /* 场次检票截止 = 开演时间 + 30 分钟（票面没有规则作用域，取通行口径）；解析不到场次时间就不判过期 */
  function cdDeadline(r) {
    var se = M.sessions.filter(function (s) { return s.code === r.session; })[0];
    var st = sessStart(se);
    if (!st) return null;
    /* 票面没有规则作用域，这里只按通行口径取 30 分钟的保守值 */
    return new Date(st.getTime() + 30 * 60000);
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
    desc: '票级明细，一行 = 一张票 × 一个场次（套票按场拆成多行，各场独立核销）。每票可验场次数量按场算，一场只有一次额度，所以状态只有：未使用 / 已使用 / 已拒绝 / 已过期；同一场次能刷几次（进出、复检）由检票规则配置，不影响本场状态。',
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
    title: '过机模式',
    desc: '过机模式是基础数据：先定有 / 无凭证，有凭证再逐个选受理凭证和各自的校验强度，只记通行、不核销次数。模式本身不绑设备，由「过机规则」选择模式并关联设备。',
    rows: M.passThrough,
    opCols: false,
    placeholder: '搜索通道名称',
    filters: [{ label: '受理凭证', col: 3, options: PT_CREDS.concat(['无凭证']) },
      { label: '状态', col: 6, options: ['启用', '停用'] }],
    toolbarActions: '<button class="btn btn-primary" data-act="addPt">新增过机模式</button>',
    cols: [
      { t: '编号', k: 'code', r: function (r) { return '<span class="mono">' + esc(r.code) + '</span>'; } },
      { t: '名称', k: 'name' },
      { t: '适用对象', k: 'target' },
      { t: '受理凭证与校验强度', k: 'cred', r: function (r) {
        if (!ptHasCred(r)) return '<span style="color:var(--muted)">无凭证（只放行、不校验）</span>';
        return ptChecks(r).map(function (c) {
          return '<div>' + esc(c.cred) + ' <span style="color:var(--muted);font-size:11px">' + esc(c.check) + '</span></div>';
        }).join('');
      } },
      { t: '有效期', k: 'valid', r: function (r) {
        return '<span class="mono">' + esc((r.validFrom || '—') + ' ~ ' + (r.validTo || '—')) + '</span>';
      } },
      { t: '引用规则', k: 'rules', r: function (r) {
        var rs = ptRules(r.code);
        return rs.length ? esc(rs.map(function (x) { return x.code; }).join(' / ')) : '<span style="color:var(--muted)">未引用</span>';
      } },
      { t: '状态', k: 'status', r: function (r) { return pill(r.status); } },
      { t: '操作人', k: 'op', r: function (r) { return esc(r.op || '—'); } },
      { t: '操作时间', k: 'opTime', r: function (r) { return '<span class="mono">' + esc(r.opTime || '—') + '</span>'; } },
      { t: '操作', k: 'ops', r: function (r) {
        var b = function (act, label, tone) {
          return '<button class="btn btn-sm' + (tone ? ' ' + tone : '') + '" data-act="' + act + '" data-key="' + esc(r.code) + '">' + esc(label) + '</button>';
        };
        var out = r.status === '停用'
          ? [b('togglePassThrough', '启用'), b('editPassThrough', '编辑'), b('delPassThrough', '删除', 'btn-danger')]
          : [b('togglePassThrough', '停用'), b('editPassThrough', '编辑')];
        return '<div style="display:flex;gap:6px">' + out.join('') + '</div>';
      } }
    ],
    detail: function (r) {
      var credRow = ptHasCred(r)
        ? ptChecks(r).map(function (c) { return c.cred + ' · ' + c.check; }).join(' / ')
        : '无凭证';
      return {
        title: r.name, sub: r.code,
        html: kv([['适用对象', r.target], ['受理凭证', credRow],
          ['有效期', (r.validFrom || '—') + ' ~ ' + (r.validTo || '—')],
          ['引用规则', ptRules(r.code).length ? ptRules(r.code).map(function (x) { return x.code + ' ' + x.name; }).join(' / ') : '未被任何过机规则引用'],
          ['结算口径', '只记录通行，不核销次数、不产生 settleSeq'], ['状态', r.status],
          ['操作人', r.op || '—'], ['操作时间', r.opTime || '—']]) +
          '<div class="inline-note" style="margin-top:14px">过机模式只是基础数据：不绑设备。设备由「过机规则」选择本模式后再关联，才形成实际过机点。</div>' +
          '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
          '<button class="btn btn-sm" data-act="togglePassThrough" data-key="' + esc(r.code) + '">' + (r.status === '启用' ? '停用' : '启用') + '</button>' +
          '<button class="btn btn-sm" data-act="editPassThrough" data-key="' + esc(r.code) + '">编辑</button>' +
          (r.status === '停用' ? '<button class="btn btn-sm btn-danger" data-act="delPassThrough" data-key="' + esc(r.code) + '">删除</button>' : '') +
          '</div>'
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
        ['命中规则', r.object || '—'], ['结果', r.result], ['操作人', r.operator || '—']];
    } else {
      pairs = [['记录编号', r.id, 'mono'], ['终端编号', r.device || '手动', 'mono'], ['终端名称', dv.name || '—'],
        ['所属剧院', dv.theater || '—'], ['类型', dv.type || '—'], ['姓名', r.name || '—'],
        ['证件类型', r.credType], ['证件号码', r.cred, 'mono'], ['过机时间', r.time, 'mono'],
        ['入口', r.entrance], ['命中规则', r.object || '—'], ['结果', r.result], ['操作人', r.operator || '—']];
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
            ['检票中台-整体架构图.png', '整体架构图', '三列：演职旁路 / 票主线 / 普通过机旁路，汇入统一事件源。票主线含入口、检票规则、策略（时间窗 · 校验强度 · 账号范围）与执行设备。'],
            ['检票中台-场景全景图.png', '场景全景图', '票与观众、检票账号与执行通道、演职、普通过机、三方闸机、数据回流六块，标出每类身份的计次、结算与拒绝口径。']
          ]
        },
        {
          t: '二 · 判定与分层', range: '图 3 – 图 4',
          d: '判定链是主干；分层图说明每个字段与判定分别落在哪一层，改配置时先定位层。',
          items: [
            ['检票中台-三层判定链.png', '三层判定链（五步执行）', '五步与刷证模拟一致：身份 → 规则 → 策略 / 公司 / 模式 → 时间窗 → 票种与次数结算。设备只属于一条规则，规则不叠加。'],
            ['检票中台-分层架构图.png', '分层架构图', '接入与基础数据、检票配置、执行与数据三层，看清每个字段与判定分别落在哪一层。']
          ]
        },
        {
          t: '三 · 执行与来源', range: '图 5 – 图 6',
          d: '一次刷证如何走过服务；最后一张是飞书原始画板的导出预览，口径与场景全景图一致。',
          items: [
            ['刷证到结算-时序图.png', '刷证到结算时序图', '持证人 → 设备 → 检票服务 → 规则 · 策略 → 记录与结算五条生命线，含账号校验与三方闸机回传。'],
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
    desc: '刷证模拟固定 5 步，任一步拒绝即终止。设备先定「能验什么」，再用设备所属的那条规则定「按什么放行」：检票规则走策略与票种次数，演职规则走公司，过机规则走过机模式。本页只解释判据，操作请去「刷证模拟」。',
    render: function () {
      var opts = [
        ['设备', '决定能验票 / 证件 / 仅过机，并锁定唯一一条规则', '设备列表（未绑定规则的设备会直接拒绝）'],
        ['凭证', '决定身份与票种、场次或人员', '票码来自检票过机明细，证件来自演职人员档案'],
        ['检票账号', '只在检票规则指定了限定账号策略时才判', '检票账号列表'],
        ['刷证时间', '决定时间窗 / 有效期校验', '手动选择，默认开演前 30 分钟']
      ];
      var steps = [
        ['1', '身份判定', '这台设备能验什么、这次刷的是什么', '票码 → 票，需要设备连接类型含验票；证件 → 演职人员（演职规则设备）或普通过机（仅过机设备）', '凭证不在票面 / 人员档案里；设备连接类型与凭证不匹配', '票码 + GT-A02 / 身份证 + PDA-012 / 票码 + PDA-022'],
        ['2', '规则匹配', '设备所属的那一条规则是否服务本次凭证', '设备只能属于一条规则：检票规则校验项目 / 场次是否覆盖，演职规则校验公司，过机规则校验模式是否存在', '设备未绑定规则、规则已停用、规则不覆盖本场 / 本公司', 'RC-001（只服务 SE-012）/ 未绑定规则的设备'],
        ['3', '策略 / 公司 / 模式', '按什么口径放行', '检票：直接用规则上写的时间窗、校验强度与账号范围，顺带判账号（不限放行，限定须在名单内）。演职：取人员档案的核验强度。过机：取模式的凭证与核验强度', '账号不在名单；限定账号却 0 个勾选', 'RC-001（限定账号）/ RC-004（不限账号）'],
        ['4', '时间窗 / 有效期', '现在能不能过', '检票：跟随演出按场次开演 ± 规则里的前后分钟数，自定义则按规则里选的起止日期时间；演职：人员档案有效期；过机：模式有效期', '不在窗口或有效期内', '开演前 30 分钟 / 开演后 20 分钟 / 过期证件'],
        ['5', '次数与结算', '这张票还能检几次、要不要计费', '检票：票种名单 → 票种放行次数 → 规则可检总次数 → 是否计入结算；演职 / 过机只记通行', '票种不在名单、超出次数上限', 'VIP 配 2 次，第三次被拦']
      ];
      var cases = [
        ['正常放行', 'T-88020 标准票', 'GT-A02（RC-001 东入口）', '张强', '通过，写入结算', '全部通过'],
        ['设备未绑规则', '任意票', '空闲设备', '张强', '拒绝', '第 2 步 · 无规则'],
        ['规则不服务本场', 'T-88201（SE-014）', 'GT-A02（RC-001 只服务 SE-012）', '张强', '拒绝', '第 2 步 · 规则覆盖范围'],
        ['票种不在规则名单', 'T-88021 普通票', 'PDA-011（RC-002 只检 VIP 与套票）', '李敏', '拒绝', '第 5 步 · 票种名单'],
        ['账号不可检', 'T-88021 普通票', 'GT-A02（RC-001 限定账号）', '陈岩', '拒绝', '第 3 步 · 账号不在名单'],
        ['次数用尽', 'T-88012 VIP（已有通过）', 'GT-A02（RC-001）', '张强', '拒绝', '第 5 步 · 次数上限'],
        ['演职公司不符', '赵强 证件（临时装卸队）', 'PDA-012（RS-001 只覆盖芭蕾舞团）', '任意', '拒绝', '第 2 步 · 公司不匹配'],
        ['过机放行', '李伟 证件', 'PDA-022（RP-001 模式 PT-02）', '任意', '通过，只记通行', '全部通过']
      ];
      return pageHead(this.title, this.desc) +
        panel('<div class="panel-body"><div class="table-wrap"><table class="data"><thead><tr><th>选项</th><th>作用</th><th>取值来源</th></tr></thead><tbody>' +
          opts.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') +
          '</tbody></table></div></div>', '<h2>可选参数</h2><span class="sect-src">刷证模拟顶部四个下拉</span>') +
        panel('<div class="panel-body"><div class="table-wrap"><table class="data"><thead><tr><th>步骤</th><th>名称</th><th>在验证什么</th><th>判据</th><th>拒绝条件</th><th>可选场景</th></tr></thead><tbody>' +
          steps.map(function (r) {
            return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td>' +
              '<td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td><td>' + esc(r[5]) + '</td></tr>';
          }).join('') + '</tbody></table></div></div>', '<h2>五步校验</h2><span class="sect-src">任一层拒绝即终止，不再往下走</span>') +
        panel('<div class="panel-body"><div class="inline-note">下表的凭证、设备与账号都来自当前演示数据，直接在「刷证模拟」里按这四列选择即可复现。</div>' +
          '<div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>场景</th><th>凭证</th><th>设备（所属规则）</th><th>账号</th><th>预期结果</th><th>卡在哪一步</th></tr></thead><tbody>' +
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
    { group: '规则管理', items: [
      { k: 'checkRules', t: '检票规则' },
      { k: 'staffRules', t: '演职人员规则' },
      { k: 'passRules', t: '过机规则' }
    ] },
    { group: '检票基础信息', subs: [
      { group: '检票信息', items: [{ k: 'sources', t: '接入机构' }, { k: 'projects', t: '项目列表' }, { k: 'sessions', t: '场次列表' }, { k: 'ticketTypes', t: '票种列表' }, { k: 'accounts', t: '检票账号列表' }] },
      { group: '检票数据', items: [{ k: 'records', t: '设备通过记录' }, { k: 'checkDetails', t: '检票过机明细' }] }
    ] },
    { group: '三方闸机检票', subs: [
      { group: '凯斯检票', items: [{ k: 'kasePackages', t: '凯斯检票包' }, { k: 'kaseTickets', t: '检票数据' }] }
    ] },
    { group: '演职人员管理', items: [{ k: 'staffCompanies', t: '演职公司列表' }, { k: 'certLevels', t: '证件级别管理' }, { k: 'staff', t: '演职人员列表' }, { k: 'staffRecords', t: '演职人员过机明细' }] },
    { group: '普通过机管理', items: [{ k: 'passThrough', t: '过机模式' }, { k: 'ptRecords', t: '普通过机明细' }] },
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
        if (act.dataset.form === 'passThrough') newPassThrough();
        else if (act.dataset.form) openForm(act.dataset.form);
        else toast('原型演示：新增表单未定义');
      } else if (a === 'editPassThrough') {
        editPassThrough(act.dataset.key);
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
      } else if (a === 'addRule') {
        openRuleForm(act.dataset.kind || '检票');
      } else if (a === 'editRule') {
        var erl = ruleByCode(act.dataset.key);
        if (!erl) return;
        if (erl.status !== '停用') { toast('启用中的规则不能编辑，请先停用或复制一份改'); return; }
        openRuleForm(erl.kind, erl.code);
      } else if (a === 'copyRule') {
        var crl = ruleByCode(act.dataset.key);
        if (crl) {
          openRuleForm(crl.kind, '', { rule: crl, devices: [], name: crl.name + '（副本）' });
          toast('已带入 ' + crl.code + ' 的配置，设备需重新选择');
        }
      } else if (a === 'toggleRule') {
        var trl = ruleByCode(act.dataset.key);
        if (trl) {
          trl.status = trl.status === '启用' ? '停用' : '启用';
          trl.updated = nowStr();
          trl.op = 'Allochen | 陈岩';
          trl.opTime = nowStr();
          toast(trl.code + ' 已' + trl.status);
          closeDrawer();
          route();
        }
      } else if (a === 'delRule') {
        var drl = ruleByCode(act.dataset.key);
        if (!drl) return;
        if (drl.status !== '停用') { toast('启用中的规则不能删除，请先停用'); return; }
        for (var ri = M.rules.length - 1; ri >= 0; ri--) {
          if (M.rules[ri].code === drl.code) M.rules.splice(ri, 1);
        }
        toast('已删除规则 ' + drl.code + '，其关联设备已解除占用');
        closeDrawer();
        route();
      } else if (a === 'setDevRule') {
        openDevRule(act.dataset.key);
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
      } else if (a === 'toggleCompany') {
        var cp = M.staffCompanies.filter(function (c) { return c.code === act.dataset.key; })[0];
        if (cp) {
          cp.status = cp.status === '启用' ? '停用' : '启用';
          toast(cp.name + ' 已' + cp.status);
          closeDrawer(); route();
        }
      } else if (a === 'addPt') {
        openPtForm('');
      } else if (a === 'delPassThrough') {
        var dpt = M.passThrough.filter(function (p) { return p.code === act.dataset.key; })[0];
        if (!dpt) return;
        if (dpt.status !== '停用') { toast('启用中的过机模式不能删除，请先停用'); return; }
        if (ptRules(dpt.code).length) { toast('该模式已被过机规则引用，请先从规则里移除'); return; }
        for (var pi = M.passThrough.length - 1; pi >= 0; pi--) {
          if (M.passThrough[pi].code === dpt.code) M.passThrough.splice(pi, 1);
        }
        toast('已删除过机模式 ' + dpt.code);
        closeDrawer(); route();
      } else if (a === 'togglePassThrough') {
        var pt = M.passThrough.filter(function (p) { return p.code === act.dataset.key; })[0];
        if (pt) {
          pt.status = pt.status === '启用' ? '停用' : '启用';
          pt.op = 'Allochen | 陈岩';
          pt.opTime = nowStr();
          toast(pt.name + ' 已' + pt.status);
          closeDrawer(); route();
        }
      } else if (a === 'editStaff') {
        editStaff(act.dataset.key);
      } else if (a === 'toggleStaff') {
        var ts = M.staff.filter(function (x) { return x.code === act.dataset.key; })[0];
        if (ts) {
          ts.status = ts.status === '开通' ? '关闭' : '开通';
          ts.opTime = nowStr();
          toast(ts.name + ' 已' + ts.status);
          closeDrawer(); route();
        }
      } else if (a === 'delStaff') {
        var ds = M.staff.filter(function (x) { return x.code === act.dataset.key; })[0];
        if (!ds) return;
        if (ds.status === '开通') { toast('开通中的人员不能删除，请先关闭'); return; }
        for (var si = M.staff.length - 1; si >= 0; si--) {
          if (M.staff[si].code === ds.code) M.staff.splice(si, 1);
        }
        toast('已删除人员 ' + ds.name);
        closeDrawer(); route();
      } else if (a === 'staffQr') {
        var qs = M.staff.filter(function (x) { return x.code === act.dataset.key; })[0];
        if (qs) downloadQr([qs]);
      } else if (a === 'staffQrBatch') {
        var pickedQr = selectedKeys();
        var qlist = M.staff.filter(function (x) {
          return x.identityType === '临时二维码' && (!pickedQr.length || pickedQr.indexOf(x.code) >= 0);
        });
        if (!qlist.length) { toast('没有「临时二维码」类型的人员，或所选人员里没有'); return; }
        downloadQr(qlist);
      } else if (a === 'staffImport') {
        $('#modalTitle').textContent = '批量导入演职人员';
        $('#modalBody').innerHTML = '<div id="formErr"></div><div class="inline-note">按模板导入：姓名、身份识别（RFID / 身份证 / 临时二维码）、RFID、证件类型、证件号码、所属公司、证件级别、有效期起止。身份识别为临时二维码时，RFID 与证件号码可留空。</div>' +
          '<div class="upload" data-upload style="margin-top:12px"><b>+</b>点击选择 Excel / CSV 文件</div>' +
          '<div style="margin-top:12px"><a class="link" href="javascript:void(0)" data-act="staffTpl">下载导入模板</a></div>';
        $('#modalMask').hidden = false;
        modalAction = function () { toast('演示环境：不写入导入数据'); };
      } else if (a === 'staffTpl') {
        downloadFile('演职人员导入模板.csv', 'text/csv;charset=utf-8',
          '\ufeff姓名,身份识别,RFID,证件类型,证件号码,所属公司,证件级别,有效期起,有效期止\n示例人员,临时二维码,,身份证,,,,2026-12-20 00:00,2026-12-31 23:59\n');
        toast('已下载导入模板');
      } else if (a === 'staffExportQr') {
        var allQr = M.staff.filter(function (x) { return x.identityType === '临时二维码'; });
        if (!allQr.length) { toast('暂无临时二维码人员'); return; }
        downloadQr(allQr);
      } else if (a === 'delDev') {
        var boundRule = ruleOfDevice(act.dataset.key);
        if (boundRule) { toast('设备已被规则 ' + boundRule.code + ' 选用，请先从规则里移除后再删除'); return; }
        for (var dd = M.devices.length - 1; dd >= 0; dd--) {
          if (M.devices[dd].code === act.dataset.key) M.devices.splice(dd, 1);
        }
        toast('已删除设备 ' + act.dataset.key);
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
        var krule = M.rules.filter(function (r) {
          return r.kind === '检票' && r.session === kcd.session;
        })[0] || M.rules.filter(function (r) {
          return r.kind === '检票' && !r.session && r.project === kcd.project;
        })[0];
        var kdup = M.records.filter(function (x) {
          return x.cred === kb.tn && x.identity === '票' && x.result === '通过';
        }).length;
        var ktime = nowStr();
        M.records.push({
          id: 'R-' + (1000 + M.records.length + 1), time: ktime, device: 'GT-A02',
          entrance: krule ? ruleEntName(krule) : '—',
          credType: '票码', cred: kb.tn, identity: '票', object: krule ? krule.code : '—',
          round: krule ? krule.round : '首次入场', result: '通过', settle: '—', operator: '系统回传'
        });
        kb.ticketStatus = '已使用'; kb.transmitStatus = '已检票'; kb.syncStatus = '已同步';
        kb.checkTime = ktime; kb.device = '一层东侧闸机 2'; kb.gate = krule ? ruleEntName(krule) : '—';
        toast(kdup
          ? '已回传：明细已更新；该票已有通过记录，按规则去重不计入次数'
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
