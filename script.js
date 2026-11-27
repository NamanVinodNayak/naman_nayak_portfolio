
// ----- Hero typing effect (terminal-style) -----
const phrases = [
  "pytest -v --gherkin tests/cbtc/",
  "verify --standard EN50128 --sil 4",
  "es_socket.send('movement_authority')",
  "signals: ALL GREEN",
];
const typed = document.getElementById("typed");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let phraseIndex = 0;
let charIndex = 0;
let deleting = false;

function typeLoop() {
  const word = phrases[phraseIndex];

  if (!deleting) {
    charIndex++;
    typed.textContent = word.slice(0, charIndex);
    if (charIndex === word.length) {
      deleting = true;
      return setTimeout(typeLoop, 1800);
    }
    return setTimeout(typeLoop, 60);
  }

  charIndex--;
  typed.textContent = word.slice(0, charIndex);
  if (charIndex === 0) {
    deleting = false;
    phraseIndex = (phraseIndex + 1) % phrases.length;
    return setTimeout(typeLoop, 400);
  }
  setTimeout(typeLoop, 30);
}

if (reduceMotion) {
  typed.textContent = phrases[0];
} else {
  typeLoop();
}

// ----- Top-left logo typing effect -----
const logoTyped = document.getElementById("logoTyped");
const logoText = "naman_nayak_portfolio";
let logoCharIndex = 0;
let logoDeleting = false;

function logoTypeLoop() {
  if (!logoTyped) return;

  if (!logoDeleting) {
    logoCharIndex++;
    logoTyped.textContent = logoText.slice(0, logoCharIndex);
    if (logoCharIndex === logoText.length) {
      logoDeleting = true;
      return setTimeout(logoTypeLoop, 2800);
    }
    return setTimeout(logoTypeLoop, 75);
  }

  logoCharIndex--;
  logoTyped.textContent = logoText.slice(0, logoCharIndex);
  if (logoCharIndex === 0) {
    logoDeleting = false;
    return setTimeout(logoTypeLoop, 500);
  }
  setTimeout(logoTypeLoop, 40);
}

if (logoTyped) {
  if (reduceMotion) {
    logoTyped.textContent = logoText;
  } else {
    logoTypeLoop();
  }
}

// ----- Nav: background on scroll + mobile menu -----
const nav = document.getElementById("top-nav");
const menu = document.getElementById("menu");
const toggle = document.querySelector(".menu-toggle");

window.addEventListener("scroll", () => {
  nav.classList.toggle("scrolled", window.scrollY > 40);
}, { passive: true });

toggle.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});

// close the mobile menu after picking a link
menu.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menu.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  });
});

// ----- Scroll reveal -----
const revealEls = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window && !reduceMotion) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add("visible"));
}

// ----- Copy email button -----
const copyBtn = document.getElementById("copyEmail");
const emailText = document.getElementById("emailText");
const emailStatus = document.getElementById("emailStatus");

if (copyBtn && emailText) {
  const copyIcon = copyBtn.innerHTML;
  const checkIcon = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  let resetTimer;

  copyBtn.addEventListener("click", async () => {
    const value = emailText.textContent.trim();
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const tmp = document.createElement("textarea");
      tmp.value = value;
      tmp.style.position = "fixed";
      tmp.style.opacity = "0";
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }

    copyBtn.classList.add("copied");
    copyBtn.innerHTML = checkIcon;
    if (emailStatus) emailStatus.textContent = "COPIED";
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      copyBtn.classList.remove("copied");
      copyBtn.innerHTML = copyIcon;
      if (emailStatus) emailStatus.textContent = "ON TIME";
    }, 2000);
  });
}

// ----- Contact receiver form -----
const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");
const sendBtn = document.getElementById("sendBtn");

if (contactForm) {
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(contactForm);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();

    const openMailto = () => {
      const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
      const body = encodeURIComponent(`From: ${name} (${email})\n\n${message}`);
      window.location.href = `mailto:namanvinodnayak19@gmail.com?subject=${subject}&body=${body}`;
    };

    if (window.location.protocol === "file:") {
      formStatus.className = "form-status ok";
      formStatus.textContent = "Opening your mail client...";
      openMailto();
      return;
    }

    sendBtn.disabled = true;
    formStatus.className = "form-status";
    formStatus.textContent = "Transmitting...";

    try {
      const res = await fetch("https://formsubmit.co/ajax/namanvinodnayak19@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name, email, message, _subject: `Portfolio Inquiry from ${name}` }),
      });
      if (!res.ok) throw new Error("Request failed");
      formStatus.className = "form-status ok";
      formStatus.textContent = "Message transmitted. All signals green.";
      contactForm.reset();
    } catch {
      formStatus.className = "form-status err";
      formStatus.textContent = "Direct send unavailable — opening mail client...";
      openMailto();
    } finally {
      sendBtn.disabled = false;
    }
  });
}

// ----- Footer year -----
document.getElementById("year").textContent = new Date().getFullYear();
