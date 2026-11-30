// Load the latest Medium posts through Medium's RSS feed and render cards.
(function () {
  "use strict";

  var list = document.getElementById("writeups-list");
  var status = document.getElementById("writeups-status");
  var intro = document.getElementById("writeups-intro");
  if (!list || !status) return;

  var feed =
    "https://api.rss2json.com/v1/api.json?rss_url=" +
    encodeURIComponent("https://medium.com/feed/@Mrrmano");
  var MAX_POSTS = 12;

  function showStatus(message, asHtml) {
    if (asHtml) {
      status.innerHTML = message;
    } else {
      status.textContent = message;
    }
    status.hidden = false;
  }

  function stripHtml(html) {
    if (!html) return "";
    var spaced = String(html).replace(
      /<(?:br|\/(?:p|div|li|h[1-6]|blockquote))\s*\/?>/gi,
      " ",
    );
    var tmp = document.createElement("div");
    tmp.innerHTML = spaced;
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  }

  function truncate(text, max) {
    if (text.length <= max) return text;
    var cut = text.slice(0, max);
    var space = cut.lastIndexOf(" ");
    if (space > max * 0.6) cut = cut.slice(0, space);
    return cut.replace(/[.,;:!?-]+$/, "") + "...";
  }

  function imageFrom(item) {
    if (item.thumbnail && /^https?:\/\//i.test(item.thumbnail)) {
      return item.thumbnail;
    }
    var html = item.content || item.description || "";
    var match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match && /^https?:\/\//i.test(match[1]) ? match[1] : "";
  }

  function readingTime(item) {
    var text = stripHtml(item.content || item.description || "");
    if (!text) return 0;
    return Math.max(1, Math.round(text.split(/\s+/).length / 200));
  }

  function formatDate(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function makeCard(item) {
    var article = document.createElement("article");
    article.className = "writeup-card";

    var link = document.createElement("a");
    link.className = "writeup-card-link";
    link.href = item.link;
    link.target = "_blank";
    link.rel = "noopener";

    var thumb = document.createElement("div");
    thumb.className = "writeup-thumb";
    var image = imageFrom(item);
    if (image) {
      var img = document.createElement("img");
      img.src = image;
      img.alt = "";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      thumb.appendChild(img);
    } else {
      var mark = document.createElement("span");
      mark.className = "writeup-thumb-mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = ">_";
      thumb.appendChild(mark);
    }

    var body = document.createElement("div");
    body.className = "writeup-body";

    var title = document.createElement("h3");
    title.className = "writeup-title";
    title.textContent = item.title || "Untitled write-up";

    var excerpt = document.createElement("p");
    excerpt.className = "writeup-excerpt";
    excerpt.textContent = truncate(
      stripHtml(item.description || item.content || ""),
      150,
    );

    var meta = document.createElement("div");
    meta.className = "writeup-meta";

    var dateText = formatDate(item.pubDate);
    if (dateText) {
      var date = document.createElement("span");
      date.textContent = dateText;
      meta.appendChild(date);
    }

    var minutes = readingTime(item);
    if (dateText && minutes) {
      var dot = document.createElement("span");
      dot.className = "writeup-dot";
      dot.setAttribute("aria-hidden", "true");
      meta.appendChild(dot);
    }
    if (minutes) {
      var read = document.createElement("span");
      read.textContent = minutes + " min read";
      meta.appendChild(read);
    }

    body.appendChild(title);
    if (excerpt.textContent) body.appendChild(excerpt);
    if (meta.childNodes.length) body.appendChild(meta);

    link.appendChild(thumb);
    link.appendChild(body);
    article.appendChild(link);
    return article;
  }

  fetch(feed)
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(function (data) {
      if (data.status !== "ok") throw new Error("Feed error");

      var items = (data.items || []).filter(function (item) {
        return item && item.title && /^https?:\/\//i.test(item.link || "");
      });

      if (!items.length) {
        if (intro) intro.textContent = "0 posts in this section.";
        showStatus("No write-ups published yet. Check back soon.");
        return;
      }

      if (intro) {
        intro.textContent =
          items.length +
          (items.length === 1 ? " post" : " posts") +
          " in this section";
      }

      items.slice(0, MAX_POSTS).forEach(function (item) {
        list.appendChild(makeCard(item));
      });
      status.hidden = true;
    })
    .catch(function () {
      if (intro) intro.textContent = "Latest from my Medium.";
      showStatus(
        'Unable to load posts right now. Read them on <a href="https://medium.com/@Mrrmano" target="_blank" rel="noopener">Medium</a>.',
        true,
      );
    });
})();
