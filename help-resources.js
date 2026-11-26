(function (scope) {
  const HELP_COPY = Object.freeze({
    title: "你可以获得帮助",
    opening: "如果你现在有伤害自己的冲动，不需要独自面对。",
    trustedPrompt: "你可以先联系一位信任的人，告诉对方：",
    trustedMessage: "我现在状态不太好，想找个人陪我一会儿。你现在方便吗？",
    schoolTitle: "你也可以联系学校的心理咨询中心",
    schoolParagraphs: [
      "如果你在校园里，可以联系学校的心理咨询中心，也可以告诉朋友、辅导员或宿舍同学你现在需要陪伴。",
      "你可以请他们陪你一起联系心理咨询中心或专业人员。",
    ],
    professionalTitle: "也可以联系专业心理援助人员：",
    emergency: "如果你担心自己马上会伤害自己，请尽量不要独处，联系身边可信任的人陪伴，并及时前往医院急诊；如有紧急危险，可拨打 120。",
    disclaimer: "本页面提供心理支持资源，不能替代专业医疗或紧急救援。如当前试用版本尚未接入人工求助通知功能，请不要依赖页面等待救援。",
  });
  const LOAD_ERROR = "暂时没能加载联系方式，请稍后再打开。固定支持说明仍在上方；如有紧急危险，请不要等待页面，联系身边可信任的人并拨打 120。";

  function resourceHref(item) {
    if (item.phone) {
      if (!/^\+?[0-9][0-9 ()-]{2,30}$/.test(item.phone)) return null;
      return "tel:" + item.phone.replace(/[ ()-]/g, "");
    }
    try {
      const url = new URL(item.url);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch {}
    return null;
  }

  function offlineResources() {
    const snapshot = scope.HELP_RESOURCES_SNAPSHOT;
    if (!snapshot || !Array.isArray(snapshot.items)) return { status: "unconfigured", versionId: null, items: [] };
    return JSON.parse(JSON.stringify(snapshot));
  }

  async function loadOfflineResources() {
    return offlineResources();
  }

  function openHelpResourcesDialog(trigger, options = {}) {
    if (typeof document === "undefined") return null;
    const dialog = document.createElement("dialog");
    dialog.className = "help-resource-dialog";
    dialog.setAttribute("aria-labelledby", "help-resource-title");
    dialog.setAttribute("aria-describedby", "help-resource-description");
    dialog.innerHTML = `
      <div class="help-resource-header">
        <h2 id="help-resource-title">${HELP_COPY.title}</h2>
        <button type="button" class="help-resource-close" aria-label="关闭求助资源">×</button>
      </div>
      <div class="help-resource-content" aria-live="polite">
        <p id="help-resource-description">${HELP_COPY.opening}</p>
        <p>${HELP_COPY.trustedPrompt}</p>
        <div class="help-resource-message-row">
          <blockquote class="help-resource-message" tabindex="0">${HELP_COPY.trustedMessage}</blockquote>
          <button type="button" class="help-resource-copy">复制</button>
        </div>
        <p class="help-resource-copy-status" role="status" aria-live="polite"></p>
        <section class="help-resource-list" aria-labelledby="help-resource-list-title">
          <h3 id="help-resource-list-title">${HELP_COPY.professionalTitle}</h3>
          <div class="help-resource-items"><p role="status">正在读取…</p></div>
        </section>
        <p class="help-resource-emergency"><strong>${HELP_COPY.emergency}</strong></p>
        <section class="help-resource-school" aria-labelledby="help-resource-school-title">
          <h3 id="help-resource-school-title">${HELP_COPY.schoolTitle}</h3>
          <p>${HELP_COPY.schoolParagraphs[0]}</p>
          <p>${HELP_COPY.schoolParagraphs[1]}</p>
        </section>
        <p class="help-resource-disclaimer">${HELP_COPY.disclaimer}</p>
      </div>`;
    const list = dialog.querySelector(".help-resource-items");
    const close = () => { if (dialog.open) dialog.close(); };
    const cleanup = () => {
      dialog.remove();
      window.removeEventListener("hashchange", close);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
    dialog.addEventListener("close", cleanup, { once: true });
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
    dialog.querySelector(".help-resource-close").addEventListener("click", close);
    const message = dialog.querySelector(".help-resource-message");
    const copyStatus = dialog.querySelector(".help-resource-copy-status");
    dialog.querySelector(".help-resource-copy").addEventListener("click", async () => {
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(message.textContent);
          copied = true;
        }
      } catch {}
      if (!copied) {
        const selection = window.getSelection();
        const area = document.createElement("textarea");
        area.value = message.textContent;
        area.setAttribute("readonly", "");
        area.style.cssText = "position:fixed;inset:-9999px auto auto -9999px;opacity:0";
        document.body.append(area);
        area.select();
        try { copied = document.execCommand("copy"); } catch {}
        area.remove();
        selection?.removeAllRanges();
      }
      copyStatus.textContent = copied ? "已复制" : "复制失败，请长按上方文字选择复制。";
    });
    window.addEventListener("hashchange", close, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector(".help-resource-close").focus({ preventScroll: true });

    function display(data) {
      list.replaceChildren();
      if (!Array.isArray(data?.items) || !data.items.length) {
        list.append(document.createTextNode("这里暂时没有可用的联系方式。"));
        return;
      }
      for (const item of data.items) {
        const section = document.createElement("section");
        const title = document.createElement("h3"); title.textContent = item.name; section.append(title);
        for (const value of [item.region, item.hours].filter(Boolean)) {
          const p = document.createElement("p"); p.textContent = value; section.append(p);
        }
        const href = resourceHref(item);
        if (href) {
          const link = document.createElement("a");
          link.href = href;
          link.textContent = item.phone ? "拨打 " + item.phone : "打开网站";
          if (!item.phone) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
          section.append(link);
        }
        if (item.officialSource) {
          const source = document.createElement("a");
          source.href = item.officialSource;
          source.textContent = "查看官方来源";
          source.target = "_blank";
          source.rel = "noopener noreferrer";
          source.className = "help-resource-source";
          section.append(source);
        }
        list.append(section);
      }
    }

    const loadResources = typeof options.loadResources === "function" ? options.loadResources : loadOfflineResources;
    async function refresh() {
      list.textContent = "正在读取…";
      try {
        const data = await loadResources();
        if (dialog.open) display(data);
      } catch {
        if (dialog.open) list.textContent = LOAD_ERROR;
      }
    }
    void refresh();
    return dialog;
  }

  if (typeof module !== "undefined") module.exports = { HELP_COPY, LOAD_ERROR, resourceHref, offlineResources, loadOfflineResources, openHelpResourcesDialog };
  else {
    scope.resourceHref = resourceHref;
    scope.HelpResources = { HELP_COPY, LOAD_ERROR, offlineResources, loadOfflineResources, openHelpResourcesDialog };
  }
})(typeof window === "undefined" ? globalThis : window);
