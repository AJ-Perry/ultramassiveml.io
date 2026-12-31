// UltraMassive Technical Solutions Specialist: chat page client.
// Replies are rendered from a small Markdown subset by building DOM nodes; no HTML from the
// service is ever inserted as markup.
(function () {
  "use strict";
  var endpointMeta = document.querySelector('meta[name="um-assistant-endpoint"]');
  var ENDPOINT = endpointMeta ? endpointMeta.getAttribute("content") : "";
  var log = document.getElementById("log");
  var form = document.getElementById("form");
  var input = document.getElementById("input");
  var send = document.getElementById("send");
  var reset = document.getElementById("reset");
  var examples = document.getElementById("examples");

  var GREETING =
    "Hello. I'm UltraMassive's Technical Solutions Specialist. I can answer technical questions about " +
    "UltraMassive, AperX and A.R.E. v5.1 and regulated AI provenance now, or build a reusable Deployment " +
    "Profile with you, one question at a time. Please don't paste keys, credentials or proprietary data.";
  var EXAMPLES = [
    "How does AperX let a third party re-verify a record?",
    "Can A.R.E. keep EU workloads inside the EU?",
    "Build a Deployment Profile for AWS + Anthropic under GDPR.",
  ];

  var history = []; // [{role, content}] as the service last signed it
  var token = null;
  var busy = false;

  // Links are kept only for these hosts and for mailto addresses at ultramassiveml.io.
  var LINK_HOSTS = ["ultramassiveml.io", "www.ultramassiveml.io", "aperx.ultramassiveml.io", "ultramassive.ml", "www.ultramassive.ml"];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function appendInline(parent, text) {
    // **bold**, `code`, and safe autolinks.
    var re = /(\*\*[^*]+\*\*|`[^`]+`|https:\/\/[^\s)<>"']+|[A-Za-z0-9._%+-]+@ultramassiveml\.io)/g;
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var t = m[0];
      if (t.slice(0, 2) === "**") parent.appendChild(el("strong", null, t.slice(2, -2)));
      else if (t[0] === "`") parent.appendChild(el("code", null, t.slice(1, -1)));
      else if (t.indexOf("@") > 0 && t.indexOf("https://") !== 0) {
        var a = el("a", null, t);
        a.href = "mailto:" + t;
        parent.appendChild(a);
      } else {
        var url = t.replace(/[.,;:!?]+$/, "");
        var host = "";
        try { host = new URL(url).hostname; } catch (e) { host = ""; }
        if (LINK_HOSTS.indexOf(host) >= 0) {
          var l = el("a", null, url);
          l.href = url;
          l.rel = "noopener noreferrer";
          l.target = "_blank";
          parent.appendChild(l);
        } else parent.appendChild(document.createTextNode(url));
        if (url.length < t.length) parent.appendChild(document.createTextNode(t.slice(url.length)));
      }
      last = m.index + t.length;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function renderMarkdown(container, md) {
    var lines = md.replace(/\r\n/g, "\n").split("\n");
    var i = 0, para = [], list = null, listType = "";
    function flushPara() {
      if (!para.length) return;
      var p = el("p");
      appendInline(p, para.join(" "));
      container.appendChild(p);
      para = [];
    }
    function flushList() { list = null; listType = ""; }
    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        flushPara(); flushList();
        var code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++;
        var pre = el("pre"), c = el("code", null, code.join("\n"));
        var btn = el("button", "copy", "Copy");
        btn.type = "button";
        btn.addEventListener("click", function (text, b) {
          return function () {
            if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { b.textContent = "Copied"; });
          };
        }(code.join("\n"), btn));
        pre.appendChild(c); pre.appendChild(btn);
        container.appendChild(pre);
        continue;
      }
      var h = /^#{1,3}\s+(.*)$/.exec(line);
      var ul = /^\s*[-*]\s+(.*)$/.exec(line);
      var ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (h) { flushPara(); flushList(); var hh = el("h3"); appendInline(hh, h[1]); container.appendChild(hh); }
      else if (ul || ol) {
        flushPara();
        var type = ul ? "ul" : "ol";
        if (!list || listType !== type) { list = el(type); listType = type; container.appendChild(list); }
        var li = el("li"); appendInline(li, (ul || ol)[1]); list.appendChild(li);
      } else if (/^\s*$/.test(line)) { flushPara(); flushList(); }
      else { flushList(); para.push(line.trim()); }
      i++;
    }
    flushPara();
  }

  function addMessage(who, text) {
    var d = el("div", "msg " + (who === "user" ? "from-user" : who === "sys" ? "from-sys" : "from-bot"));
    if (who === "bot") renderMarkdown(d, text);
    else d.textContent = text;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }

  function setBusy(b) {
    busy = b;
    input.disabled = b;
    send.disabled = b;
  }

  function showExamples(show) {
    examples.textContent = "";
    if (!show) return;
    EXAMPLES.forEach(function (q) {
      var b = el("button", null, q);
      b.type = "button";
      b.addEventListener("click", function () { ask(q); });
      examples.appendChild(b);
    });
  }

  function start() {
    history = [];
    token = null;
    log.textContent = "";
    addMessage("bot", GREETING);
    showExamples(true);
    input.value = "";
    input.focus();
  }

  function ask(text) {
    text = (text || "").trim();
    if (!text || busy) return;
    showExamples(false);
    var bubble = addMessage("user", text);
    var outgoing = history.concat([{ role: "user", content: text }]);
    var loading = el("div", "loading");
    loading.innerHTML = "<span></span><span></span><span></span>";
    log.appendChild(loading);
    log.scrollTop = log.scrollHeight;
    setBusy(true);

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: outgoing, token: token }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
      })
      .then(function (res) {
        loading.remove();
        if (res.status === 200 && res.body.reply) {
          history = outgoing.concat([{ role: "assistant", content: res.body.reply }]);
          token = res.body.token;
          addMessage("bot", res.body.reply);
          input.value = "";
          return;
        }
        var msg = (res.body && res.body.message) || "The assistant couldn't answer just now. Please try again.";
        if (res.status === 422) {
          bubble.remove(); // the flagged text was never sent on; take it off the page too
          input.value = "";
        }
        addMessage("sys", msg);
        if (res.status === 409) start();
      })
      .catch(function () {
        loading.remove();
        addMessage("sys", "The assistant is unreachable right now. You can email contact@ultramassiveml.io.");
        document.querySelector(".dot").classList.add("off");
      })
      .then(function () { setBusy(false); input.focus(); });
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input.value); }
  });
  reset.addEventListener("click", start);
  start();
})();
