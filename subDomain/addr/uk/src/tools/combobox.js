/* combobox.js —— 可搜索、按组展示的地区选择器（零依赖，ES module）。
 *
 * 本文件在 us / uk / fr 三个单元各存一份**逐字节相同**的副本，国家差异只通过入参传入
 * （groups / noMatch），回归用例会校验三份副本一致。
 *
 * 用法：
 *   import { mountCombo } from "./combobox.js";
 *   const combo = mountCombo({ input, pop, list, empty, groups, noMatch });
 *   combo.value // 当前选中项的 value
 *
 * groups = [{ label?, items: [{ value, label, meta? }] }]
 *   label 省略的那一组不画分组标题，用于顶部固定的「随机」项；
 *   meta 是右侧那列灰色小字（可选，如条数、单位），不参与选中态只参与搜索。
 *
 * 交互：点击/聚焦展开；打字即过滤（忽略大小写与重音，可搜 value 如 "PA"、"75"）；
 *       ↑↓ 移动、Enter 选中、Esc 收起并回显。选中值存于 input.dataset.code，
 *       输入框文字只负责显示与搜索，失焦时自动回显而不保留半截输入。
 */

const fold = (s) => String(s)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase();

export function mountCombo({ input, pop, list, empty, groups, noMatch }) {
  const items = [];
  const byValue = new Map();
  const headers = [];

  for (const g of groups) {
    if (g.label) {
      const h = document.createElement("li");
      h.className = "combo-group";
      h.setAttribute("role", "presentation");
      h.setAttribute("aria-hidden", "true");
      h.textContent = g.label;
      list.appendChild(h);
      headers.push({ el: h, opts: [] });
    }
    for (const it of g.items) {
      const li = document.createElement("li");
      li.className = "combo-opt";
      li.id = "opt-" + input.id + "-" + it.value;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      li.dataset.value = it.value;
      const name = document.createElement("span");
      name.className = "combo-opt-label";
      name.textContent = it.label;
      li.appendChild(name);
      if (it.meta) {
        const meta = document.createElement("span");
        meta.className = "combo-opt-meta";
        meta.textContent = it.meta;
        li.appendChild(meta);
      }
      list.appendChild(li);
      const rec = {
        value: it.value,
        label: it.label,
        el: li,
        hay: fold(it.label + " " + (it.meta || "")) + " " + fold(it.value),
      };
      items.push(rec);
      byValue.set(it.value, rec);
      if (headers.length) headers[headers.length - 1].opts.push(rec);
    }
  }

  let value = items.length ? items[0].value : "";
  let visible = [];
  let active = -1;
  let open = false;

  function paintSelection() {
    const cur = byValue.get(value);
    input.value = cur ? cur.label : "";
    input.dataset.code = value;
    for (const r of items) {
      const on = r.value === value;
      r.el.setAttribute("aria-selected", on ? "true" : "false");
      r.el.classList.toggle("is-selected", on);
    }
  }

  function paintActive() {
    for (const r of visible) r.el.classList.remove("is-active");
    const cur = active >= 0 ? visible[active] : null;
    if (cur) {
      cur.el.classList.add("is-active");
      input.setAttribute("aria-activedescendant", cur.el.id);
      cur.el.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function applyFilter() {
    const q = fold(input.value.trim());
    const cur = byValue.get(value);
    const searching = q.length > 0 && !(cur && fold(cur.label) === q);
    visible = [];
    for (const r of items) {
      r.el.hidden = searching && r.hay.indexOf(q) === -1;
      if (!r.el.hidden) visible.push(r);
    }
    for (const h of headers) h.el.hidden = !h.opts.some((r) => !r.el.hidden);
    empty.hidden = visible.length > 0;
    active = -1;
    paintActive();
  }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    pop.hidden = !open;
    input.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) applyFilter();
  }

  function setActive(i) {
    if (!visible.length) { active = -1; paintActive(); return; }
    active = (i + visible.length) % visible.length;
    paintActive();
  }

  function pick(v) {
    if (byValue.has(v)) value = v;
    paintSelection();
    setOpen(false);
  }

  input.addEventListener("focus", () => setOpen(true));
  input.addEventListener("click", () => setOpen(true));
  input.addEventListener("input", () => {
    setOpen(true);
    applyFilter();
    if (visible.length) setActive(0);
  });
  input.addEventListener("blur", () => {
    setOpen(false);
    paintSelection();
  });
  input.addEventListener("keydown", (ev) => {
    /* 选中态下直接打字 = 开始新搜索，而不是把字接在已选文字后面 */
    if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const cur = byValue.get(value);
      if (cur && input.value === cur.label) input.value = "";
    }
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      if (!open) setOpen(true);
      setActive(active < 0 ? 0 : active + 1);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      if (!open) setOpen(true);
      setActive(active < 0 ? visible.length - 1 : active - 1);
    } else if (ev.key === "Enter") {
      if (open && active >= 0) {
        ev.preventDefault();
        pick(visible[active].value);
      }
    } else if (ev.key === "Escape" && open) {
      ev.preventDefault();
      setOpen(false);
      paintSelection();
    }
  });

  /* 点选项时别让输入框先失焦把面板收掉 */
  pop.addEventListener("mousedown", (ev) => ev.preventDefault());
  list.addEventListener("click", (ev) => {
    const li = ev.target.closest(".combo-opt");
    if (li) pick(li.dataset.value);
  });

  if (!noMatch) empty.hidden = true;
  else empty.textContent = noMatch;
  paintSelection();

  return {
    get value() { return value; },
    set(v) {
      if (byValue.has(v)) { value = v; paintSelection(); }
    },
    close() { setOpen(false); paintSelection(); },
  };
}
