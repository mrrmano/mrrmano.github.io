(() => {
  const safeUrl = (value) => {
    try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; }
    catch { return ""; }
  };
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const render = async () => {
    const response = await fetch("https://mrrmano-admin-api.mrrmano.workers.dev/api/public", { cache: "no-store" });
    if (!response.ok) throw new Error("CMS content unavailable");
    const data = await response.json();
    const iconHref = data.faviconUploaded === true
      ? "https://mrrmano-admin-api.mrrmano.workers.dev/favicon?v=" + encodeURIComponent(data.faviconUpdatedAt || "1")
      : safeUrl(data.faviconUrl);
    if (iconHref) {
      let icon = document.querySelector('link[rel~="icon"]');
      if (!icon) { icon = document.createElement("link"); icon.rel = "icon"; document.head.append(icon); }
      icon.href = iconHref;
    }
    const tagline = document.querySelector("[data-cms-tagline]") ||
      document.querySelector("main .text-darkgrey.text-mono.my-2");
    if (tagline && typeof data.tagline === "string") {
      tagline.textContent = data.tagline;
      document.querySelectorAll('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]').forEach((meta) => {
        meta.setAttribute("content", data.tagline);
      });
    }
    document.querySelectorAll("[data-cms-home]").forEach((node) => {
      const index = Number(node.getAttribute("data-cms-home"));
      const value = data.homeParagraphs && data.homeParagraphs[index];
      if (typeof value === "string") node.textContent = value;
    });
    const projectsIntro = document.querySelector("[data-cms-projects-intro]");
    if (projectsIntro && typeof data.projectsIntro === "string") projectsIntro.textContent = data.projectsIntro;
    const profileLabel = Array.from(document.querySelectorAll("b.section-label"))
      .find((node) => node.textContent.trim() === "Profiles");
    const profileList = profileLabel && profileLabel.nextElementSibling;
    if (profileList && profileList.tagName === "UL" && Array.isArray(data.profiles)) {
      profileList.replaceChildren();
      data.profiles.forEach((item) => {
        const href = safeUrl(item.url);
        const li = make("li");
        const link = make("a");
        if (href) { link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer"; }
        link.append(make("i", "", item.platform || "Profile"));
        li.append(link, document.createTextNode(" - " + (item.handle || "")));
        profileList.append(li);
      });
    }
    const certificationList = document.querySelector("ul.certification-list");
    if (certificationList && Array.isArray(data.certifications)) {
      certificationList.replaceChildren();
      data.certifications.forEach((item) => {
        const li = make("li");
        const href = safeUrl(item.url);
        const link = make("a");
        if (href) { link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer"; }
        link.append(make("i", "", item.name || "Certification"));
        li.append(link, document.createTextNode(" - " + (item.issuer || "")));
        certificationList.append(li);
      });
    }
    const experienceColumn = document.querySelector("main .col-xl-6");
    if (experienceColumn && Array.isArray(data.experience)) {
      const oldSections = Array.from(experienceColumn.children).filter((node) =>
        node.tagName === "DIV" && node.querySelector("h2.h4")
      );
      if (oldSections.length) {
        const holder = make("div", "cms-experience-list");
        oldSections[0].before(holder);
        oldSections.forEach((node) => node.remove());
        data.experience.forEach((item) => {
          const section = make("section", "mt-5 text-grey text-spacey");
          section.append(make("h2", "h4", item.role || "Experience"));
          const meta = [item.organization, item.type].filter(Boolean).join(" · ");
          if (meta) section.append(make("div", "text-darkgrey text-mono", meta));
          if (item.period) section.append(make("div", "text-darkgrey text-mono", item.period));
          if (item.location) section.append(make("div", "text-darkgrey text-mono", item.location));
          if (item.description) section.append(make("p", "mt-3", item.description));
          holder.append(section);
        });
      }
    }
    const projectColumn = document.querySelector("main .col-xl-6");
    if (projectColumn && Array.isArray(data.projects) && data.projects.length) {
      const intro = projectColumn.querySelector("[data-cms-projects-intro]");
      if (intro) {
        const following = intro.nextElementSibling;
        if (following && following.tagName === "P") following.hidden = true;
        const holder = make("div", "cms-projects-list");
        intro.after(holder);
        data.projects.forEach((item) => {
          const card = make("article", "mt-5 text-grey text-spacey");
          card.append(make("h2", "h4", item.title || "Project"));
          if (item.description) card.append(make("p", "mt-3", item.description));
          const href = safeUrl(item.url);
          if (href) {
            const link = make("a", "", "View project");
            link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer";
            card.append(link);
          }
          holder.append(card);
        });
      }
    }
  };
  render().then(() => {
    document.documentElement.classList.remove("cms-pending");
    document.documentElement.classList.add("cms-ready");
  }).catch((error) => {
    // Reveal the static fallback only if the CMS request genuinely fails.
    document.documentElement.classList.remove("cms-pending");
    console.warn("Portfolio CMS content could not be loaded; showing static page content.", error);
  });
})();