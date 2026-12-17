/* ============================================================
   登录门 · 前端暗号校验
   ------------------------------------------------------------
   · 暗号只做“门帘”，不是安全边界：任何人查看源码都能绕过。
     想真正挡住访问，需要把校验放到 server.js（服务端）。
   · 校验通过后写 sessionStorage，同一标签页刷新不再重复询问；
     关掉标签页 / 换标签页需要重新输入。
   ============================================================ */
(() => {
  "use strict";

  // 👉 想改暗号，只改这一行（大小写不敏感，首尾空格自动忽略）
  const PASSWORD = "wllzx";

  const SESSION_KEY = "xmas-gate-ok-v1"; // 与 index.html <head> 里的预检查保持一致
  const MAX_TRIES = 5;                   // 连续输错这么多次后，冷却 4 秒
  const COOLDOWN_MS = 4000;

  const gate = document.getElementById("gate");
  if (!gate) return;

  const html = document.documentElement;
  const card = gate.querySelector(".gate__card");
  const form = document.getElementById("gate-form");
  const input = document.getElementById("gate-pass");
  const eye = document.getElementById("gate-eye");
  const errorEl = document.getElementById("gate-error");
  const submit = document.getElementById("gate-submit");
  const submitText = document.getElementById("gate-submit-text");
  const experience = document.getElementById("experience");

  const WRONG_LINES = [
    "暗号不对，再想一想 ✦",
    "不是这个，再试试看",
    "还差一点点，别急",
    "这棵树还没认出你",
  ];

  let tries = 0;
  let cooling = false;
  let unlocked = false;

  function remembers() {
    try { return sessionStorage.getItem(SESSION_KEY) === "1"; } catch (e) { return false; }
  }

  /* ---------- 已经解锁过：静默让路 ---------- */
  if (remembers() || html.classList.contains("gate-passed")) {
    html.classList.add("gate-passed");
    gate.remove();
    if (experience) experience.inert = false;
    return;
  }

  // 门没开之前，先冻结后面的整个体验层（避免 Tab 键跑进背景控件）
  if (experience) experience.inert = true;

  /* ---------- 屏蔽主站的全局快捷键（D / V / R / P） ---------- */
  // app.js 在 window 的冒泡阶段监听；我们在 document 的捕获阶段先截住。
  document.addEventListener("keydown", (e) => {
    if (unlocked) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return; // 输入暗号时本来就该放行
    e.stopPropagation();
  }, true);

  /* ---------- 交互 ---------- */

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.classList.add("is-shown");
  }

  function clearError() {
    if (!errorEl) return;
    errorEl.classList.remove("is-shown");
    errorEl.textContent = "";
  }

  function shake() {
    if (!card) return;
    card.classList.remove("is-shaking");
    void card.offsetWidth; // 强制重排，让动画可以连续触发
    card.classList.add("is-shaking");
    card.addEventListener("animationend", function done() {
      card.classList.remove("is-shaking");
      card.removeEventListener("animationend", done);
    });
  }

  function startCooldown() {
    cooling = true;
    let left = Math.ceil(COOLDOWN_MS / 1000);
    if (submit) submit.disabled = true;
    const tick = () => {
      if (!left) {
        cooling = false;
        if (submit) submit.disabled = false;
        if (submitText) submitText.textContent = "点亮圣诞树";
        showError("慢慢来，再试一次 ✦");
        return;
      }
      if (submitText) submitText.textContent = `等一下… ${left}`;
      left -= 1;
      setTimeout(tick, 1000);
    };
    tick();
  }

  function unlock() {
    unlocked = true;
    try { sessionStorage.setItem(SESSION_KEY, "1"); } catch (e) { /* 隐私模式忽略 */ }

    if (submit) submit.classList.remove("is-busy");
    if (submitText) submitText.textContent = "门开了";

    gate.classList.add("is-open");

    if (experience) experience.inert = false;

    // 等淡出动画走完再移除节点；gate-passed 也必须延后，
    // 否则 display:none 会瞬间掐掉淡出过程。
    setTimeout(() => {
      html.classList.add("gate-passed");
      gate.remove();
    }, 950);
  }

  function verify() {
    if (unlocked || cooling) return;

    const value = (input ? input.value : "").trim().toLowerCase();
    if (!value) {
      showError("还没输入暗号呢");
      shake();
      if (input) input.focus();
      return;
    }

    clearError();
    if (submit) submit.classList.add("is-busy");
    if (submitText) submitText.textContent = "正在点亮…";

    // 一点仪式感：给校验留出呼吸的停顿
    setTimeout(() => {
      if (value === PASSWORD.toLowerCase()) {
        unlock();
        return;
      }

      tries += 1;
      if (submit) submit.classList.remove("is-busy");
      if (submitText) submitText.textContent = "点亮圣诞树";
      showError(WRONG_LINES[(tries - 1) % WRONG_LINES.length]);
      shake();
      if (input) {
        input.value = "";
        input.focus();
      }
      if (tries >= MAX_TRIES) {
        tries = 0;
        startCooldown();
      }
    }, 420);
  }

  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      verify();
    });
  }

  if (eye) {
    eye.addEventListener("click", () => {
      if (!input) return;
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      input.classList.toggle("is-revealed", reveal);
      eye.textContent = reveal ? "隐藏" : "显示";
      eye.setAttribute("aria-pressed", String(reveal));
      eye.setAttribute("aria-label", reveal ? "隐藏暗号" : "显示暗号");
      input.focus();
    });
  }

  if (input) {
    input.addEventListener("input", clearError);
  }

  // 桌面端才自动聚焦，避免手机上直接弹出键盘挡住卡片
  if (window.matchMedia("(min-width: 720px)").matches && input) {
    setTimeout(() => input.focus({ preventScroll: true }), 520);
  }
})();
